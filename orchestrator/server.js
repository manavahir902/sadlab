const express = require('express');
const http = require('http');
const httpProxy = require('http-proxy');
const { execFile } = require('child_process');
const crypto = require('crypto');
const path = require('path');

const app = express();
const server = http.createServer(app);
server.requestTimeout = 0;
const proxy = httpProxy.createProxyServer({ ws: true, timeout: 0, proxyTimeout: 0 });

const PORT = process.env.PORT || 3000;
const ISOLATED_NETWORK = process.env.ISOLATED_NETWORK || 'sandbox_isolated';
const SESSION_TTL_SECONDS = parseInt(process.env.SESSION_TTL_SECONDS || '1500', 10); // 25 min
const MAX_CONCURRENT_CONTAINERS = parseInt(process.env.MAX_CONTAINERS || '12', 10);
const MAX_PER_IP = parseInt(process.env.MAX_PER_IP || '2', 10);

app.set('trust proxy', true);
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Catalog of available troubleshooting scenarios
const SCENARIOS = {
  '01-nginx-port-conflict': {
    id: '01-nginx-port-conflict',
    title: '01. Nginx Won\'t Start (Port Conflict)',
    difficulty: 'Easy',
    tags: ['Nginx', 'Ports', 'Systemd'],
    image: 'sadserver-scenario-01',
    description: 'Nginx is failing to bind to port 80. Find what is occupying port 80, stop it, and start Nginx so http://127.0.0.1:80 serves the Nginx page.',
    hints: [
      'Check listening sockets with `ss -tulpn` or `ps aux`',
      'Kill the conflicting Python process, then run `systemctl start nginx`'
    ]
  },
  '02-broken-app-permissions': {
    id: '02-broken-app-permissions',
    title: '02. Broken App Permissions & Nginx Config',
    difficulty: 'Medium',
    tags: ['Permissions', 'Nginx', 'Linux'],
    image: 'sadserver-scenario-02',
    description: 'Make http://127.0.0.1:8080/health return HTTP 200 with the JSON payload from /var/www/app/health.json.',
    hints: [
      'Check `/etc/nginx/sites-enabled/` vs `/etc/nginx/sites-available/app.conf`',
      'Check directory and file permissions on `/var/www/app` (755) and `/var/www/app/health.json` (644), then `systemctl reload nginx`'
    ]
  },
  '03-broken-hosts-upstream': {
    id: '03-broken-hosts-upstream',
    title: '03. Broken Internal DNS (/etc/hosts)',
    difficulty: 'Easy',
    tags: ['Networking', 'DNS', 'Nginx'],
    image: 'sadserver-scenario-03',
    description: 'http://127.0.0.1:80/api is timing out or returning 502. Diagnose why Nginx cannot reach api.internal:9000 and fix it.',
    hints: [
      'Test `curl -v http://127.0.0.1:80/api` and inspect `/etc/nginx/sites-available/default`',
      'Check `/etc/hosts` for where `api.internal` points vs where port 9000 is listening (`ss -tulpn`)'
    ]
  },
  '04-nginx-syntax-debug': {
    id: '04-nginx-syntax-debug',
    title: '04. Broken Nginx Config & Port Mismatch',
    difficulty: 'Medium',
    tags: ['Nginx', 'Systemd', 'Config'],
    image: 'sadserver-scenario-04',
    description: 'Nginx failed to start due to a configuration error, and the production site must listen on port 8082. Fix /etc/nginx/conf.d/prod.conf and start Nginx.',
    hints: [
      'Run `nginx -t` to pinpoint the exact syntax error and line number',
      'Fix the missing semicolon, change the port to `8082`, and run `systemctl start nginx`'
    ]
  }
};

// In-memory session registry: sessionId -> { containerId, containerName, ip, clientIp, scenarioId, expiresAt }
const sessions = new Map();
let totalStarts = 0;
let totalSolves = 0;

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (fwd) return fwd.split(',')[0].trim();
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function dockerExec(args) {
  return new Promise((resolve, reject) => {
    execFile('docker', args, { timeout: 15000 }, (err, stdout, stderr) => {
      if (err) {
        return reject(new Error(stdout?.trim() || stderr?.trim() || err.message));
      }
      resolve(stdout.trim());
    });
  });
}

function waitForTtyd(ip, timeoutMs = 5000) {
  const start = Date.now();
  return new Promise((resolve) => {
    const attempt = () => {
      const req = http.get(`http://${ip}:7681/`, (res) => {
        res.resume();
        resolve(true);
      });
      req.on('error', () => {
        if (Date.now() - start >= timeoutMs) return resolve(false);
        setTimeout(attempt, 200);
      });
      req.setTimeout(500, () => req.destroy());
    };
    attempt();
  });
}

// Cleanup orphaned sad-* containers on startup
async function cleanupOrphans() {
  try {
    const ids = await dockerExec(['ps', '-q', '--filter', 'name=sad-']);
    if (ids) {
      const list = ids.split(/\s+/).filter(Boolean);
      if (list.length > 0) {
        await dockerExec(['rm', '-f', ...list]);
        console.log(`Cleaned up ${list.length} orphaned container(s) on startup.`);
      }
    }
  } catch (err) {
    console.error('Orphan cleanup error:', err.message);
  }
}

// List scenarios
app.get('/api/scenarios', (req, res) => {
  res.json({
    scenarios: Object.values(SCENARIOS),
    activeCount: sessions.size,
    maxContainers: MAX_CONCURRENT_CONTAINERS
  });
});

// Start a scenario container
app.post('/api/start', async (req, res) => {
  try {
    const { scenarioId } = req.body;
    const scenario = SCENARIOS[scenarioId];
    if (!scenario) {
      return res.status(404).json({ error: 'Scenario not found' });
    }
    if (sessions.size >= MAX_CONCURRENT_CONTAINERS) {
      return res.status(429).json({ error: 'Server is at max capacity. Please try again in a few minutes.' });
    }

    const clientIp = getClientIp(req);
    const ipSessions = Array.from(sessions.values()).filter((s) => s.clientIp === clientIp);
    if (ipSessions.length >= MAX_PER_IP) {
      return res.status(429).json({
        error: `You already have ${MAX_PER_IP} active sandbox(es). Please end an existing session first.`
      });
    }

    const sessionId = crypto.randomBytes(6).toString('hex');
    const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
    const containerName = `sad-${sessionId}`;

    // Hardened container execution: zero internet egress + dropped capabilities + resource quotas
    const containerId = await dockerExec([
      'run', '-d', '--rm',
      '--name', containerName,
      '--network', ISOLATED_NETWORK,
      '--memory', '256m',
      '--cpus', '0.5',
      '--pids-limit', '128',
      '--cap-drop', 'ALL',
      '--cap-add', 'NET_BIND_SERVICE',
      '--cap-add', 'CHOWN',
      '--cap-add', 'DAC_OVERRIDE',
      '--cap-add', 'SETUID',
      '--cap-add', 'SETGID',
      '--cap-add', 'KILL',
      '--security-opt', 'no-new-privileges:true',
      '--label', `sadserver.session=${sessionId}`,
      '--label', `sadserver.expires=${expiresAt}`,
      scenario.image
    ]);

    const ip = await dockerExec([
      'inspect', '-f',
      `{{(index .NetworkSettings.Networks "${ISOLATED_NETWORK}").IPAddress}}`,
      containerId
    ]);

    if (!ip) {
      await dockerExec(['rm', '-f', containerId]).catch(() => {});
      return res.status(500).json({ error: 'Failed to assign isolated container IP' });
    }

    sessions.set(sessionId, {
      sessionId,
      containerId,
      containerName,
      ip,
      clientIp,
      scenarioId,
      expiresAt,
      solved: false
    });
    totalStarts += 1;

    await waitForTtyd(ip);

    res.json({
      sessionId,
      scenario,
      terminalUrl: `/terminal/${sessionId}/`,
      expiresAt
    });
  } catch (err) {
    console.error('Error starting scenario:', err);
    res.status(500).json({ error: err.message });
  }
});

// Check solution inside container
app.post('/api/check/:sessionId', async (req, res) => {
  const session = sessions.get(req.params.sessionId);
  if (!session) {
    return res.status(404).json({ solved: false, message: 'Session expired or not found.' });
  }

  try {
    const output = await dockerExec(['exec', session.containerId, '/usr/local/bin/check.sh']);
    if (!session.solved) {
      session.solved = true;
      totalSolves += 1;
    }
    res.json({ solved: true, message: output || 'SOLVED!' });
  } catch (err) {
    res.json({ solved: false, message: err.message || 'Not solved yet. Keep debugging!' });
  }
});

// Destroy session early
app.delete('/api/session/:sessionId', async (req, res) => {
  const session = sessions.get(req.params.sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }
  sessions.delete(session.sessionId);
  await dockerExec(['rm', '-f', session.containerId]).catch(() => {});
  res.json({ destroyed: true });
});

// Prometheus-compatible metrics endpoint
app.get('/metrics', (req, res) => {
  res.set('Content-Type', 'text/plain');
  res.send(
    `# HELP sadservers_active_containers Number of currently running scenario containers\n` +
    `# TYPE sadservers_active_containers gauge\n` +
    `sadservers_active_containers ${sessions.size}\n` +
    `# HELP sadservers_total_starts Total scenario containers started\n` +
    `# TYPE sadservers_total_starts counter\n` +
    `sadservers_total_starts ${totalStarts}\n` +
    `# HELP sadservers_total_solves Total scenario challenges solved\n` +
    `# TYPE sadservers_total_solves counter\n` +
    `sadservers_total_solves ${totalSolves}\n`
  );
});

// Proxy HTTP traffic for /terminal/:sessionId/* -> http://<container_ip>:7681/*
app.use('/terminal/:sessionId', (req, res) => {
  const session = sessions.get(req.params.sessionId);
  if (!session) {
    return res.status(404).send('Terminal session expired or not found.');
  }
  proxy.web(req, res, { target: `http://${session.ip}:7681` }, (err) => {
    console.error('HTTP proxy error:', err.message);
    if (!res.headersSent) res.status(502).send('Terminal starting, please refresh in a second.');
  });
});

// Proxy WebSocket upgrades for ttyd (/terminal/:sessionId/ws)
server.on('upgrade', (req, socket, head) => {
  const match = req.url.match(/^\/terminal\/([a-f0-9]+)(\/.*)?$/);
  if (!match) {
    socket.destroy();
    return;
  }
  const sessionId = match[1];
  const session = sessions.get(sessionId);
  if (!session) {
    socket.destroy();
    return;
  }
  socket.setTimeout(0);
  socket.setNoDelay(true);
  socket.setKeepAlive(true, 10000);
  req.url = match[2] || '/';
  proxy.ws(req, socket, head, { target: `http://${session.ip}:7681` }, (err) => {
    console.error('WS proxy error:', err.message);
    socket.destroy();
  });
});

proxy.on('error', (err) => {
  console.error('Proxy error:', err.message);
});

// Auto-reaper: destroy expired containers every 30 seconds
setInterval(async () => {
  const now = Math.floor(Date.now() / 1000);
  for (const [id, session] of sessions.entries()) {
    if (now >= session.expiresAt) {
      console.log(`Reaping expired session ${id} (${session.containerName})`);
      sessions.delete(id);
      await dockerExec(['rm', '-f', session.containerId]).catch(() => {});
    }
  }
}, 30000);

cleanupOrphans().then(() => {
  server.listen(PORT, () => {
    console.log(`SadLab Orchestrator listening on port ${PORT}`);
  });
});

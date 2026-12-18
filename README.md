# SadLab - Ephemeral Linux & DevOps Troubleshooting Lab

> **Status Notice:** The live public demo at `https://sadlab.manavahir.me` is temporarily paused/offline to conserve cloud credits. You can still run the full SadLab platform locally in 1 minute using Docker (see [Run Locally in 1 Minute](#run-locally-in-1-minute) below).

An open-source, self-hosted **Linux & DevOps troubleshooting platform** ([github.com/manavahir902/sadlab](https://github.com/manavahir902/sadlab)). Users spin up isolated, zero-egress Debian containers in one click, debug broken services in a browser terminal (`ttyd` + `systemctl`), and verify their fix against automated grading scripts (`check.sh`).

## Architecture

```mermaid
flowchart LR
    U[User Browser] -->|HTTPS / WebSocket| C[Caddy Reverse Proxy]
    C --> O[Node.js Orchestrator]
    O -->|docker run --internal| S1[Scenario Container 1<br/>ttyd :7681 + systemctl]
    O -->|docker run --internal| S2[Scenario Container N<br/>256MB RAM / 0.5 CPU]
    P[Prometheus + cAdvisor] -->|Scrape /metrics| O
```

### Security & Isolation Highlights
- **Zero-Egress Sandbox Network:** All scenario containers attach to `sandbox_isolated` (`docker network create --internal`), blocking outbound internet access to prevent abuse.
- **Least-Privilege Containers:** Runs without `--privileged`, drops all Linux capabilities (`--cap-drop=ALL`) except minimal service needs, enforces `no-new-privileges`, and caps CPU (`0.5`), RAM (`256m`), and PIDs (`128`).
- **Per-IP Rate Limiting & Auto-Reaper:** Limits concurrent sandboxes per IP (`MAX_PER_IP=2`), cleans up orphaned containers on boot, and automatically destroys expired sessions after 25 minutes.
- **Real `systemctl` Experience:** Uses `docker-systemctl-replacement` inside unprivileged containers so standard commands (`systemctl start nginx`, `systemctl status nginx`, `ss -tulpn`, `nginx -t`) work naturally.

## Scenarios Included
1. **01-nginx-port-conflict** (`Easy`) - Identify and stop a rogue process squatting on port 80, then start Nginx.
2. **02-broken-app-permissions** (`Medium`) - Fix missing Nginx site symlink and broken file permissions on `/var/www/app/health.json`.
3. **03-broken-hosts-upstream** (`Easy`) - Diagnose and fix a broken `/etc/hosts` entry causing Nginx 502/timeouts.
4. **04-nginx-syntax-debug** (`Medium`) - Debug an Nginx configuration syntax error with `nginx -t` and update the listening port.

## Run Locally in 1 Minute

```bash
# 1. Create the zero-egress Docker network
docker network create --driver bridge --internal sandbox_isolated

# 2. Build the scenario images
for d in scenarios/*/; do
  name=$(basename "$d" | cut -d- -f1)
  docker build -t "sadserver-scenario-$name" "$d"
done

# 3. Start Orchestrator, Caddy, cAdvisor, and Prometheus
docker compose up -d --build
```

Open `http://localhost` in your browser!

## Contributing (Add Scenarios & Features)

We welcome contributions from other DevOps builders!
See **[CONTRIBUTING.md](./CONTRIBUTING.md)** for the full guide on adding new troubleshooting scenarios or UI/backend features.

- Contributors fork the repo and open a **Pull Request** to `main`.
- GitHub Actions automatically discovers and tests every scenario in `scenarios/` and scans images with **Trivy**.
- Once a maintainer approves and merges the PR into `main`, changes deploy to **https://sadlab.manavahir.me**.

## Deploy to AWS with Terraform

```bash
cd terraform
terraform init
MY_IP=$(curl -s https://checkip.amazonaws.com)
terraform apply -var="my_ip_cidr=${MY_IP}/32"
```

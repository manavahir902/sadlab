#!/bin/bash

# Break /etc/hosts so api.internal points to an unreachable IP
echo "10.255.255.1 api.internal" >> /etc/hosts

# Start backend API on 127.0.0.1:9000
python3 -m http.server 9000 --bind 127.0.0.1 --directory /opt/api >/dev/null 2>&1 &

# Start Nginx
systemctl start nginx >/dev/null 2>&1 || true

cat << 'EOF' > /etc/motd

=================================================================
  SCENARIO 03: Broken Internal DNS (/etc/hosts)
  Goal: http://127.0.0.1:80/api is timing out / returning 502.
  Diagnose why Nginx cannot reach the backend at api.internal:9000
  and fix it so http://127.0.0.1:80/api returns HTTP 200.
=================================================================

EOF

exec ttyd -W -p 7681 bash --login

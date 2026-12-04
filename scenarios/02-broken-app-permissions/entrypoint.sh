#!/bin/bash

systemctl start nginx >/dev/null 2>&1 || true

cat << 'EOF' > /etc/motd

=================================================================
  SCENARIO 02: Broken App Permissions & Nginx Config
  Goal: Make http://127.0.0.1:8080/health return HTTP 200
  with the JSON payload from /var/www/app/health.json.
  Hint: Check /etc/nginx/sites-available/app.conf and file permissions.
=================================================================

EOF

exec ttyd -W -p 7681 bash --login

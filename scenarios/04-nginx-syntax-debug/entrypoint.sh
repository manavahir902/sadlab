#!/bin/bash

# Attempt to start Nginx (fails due to syntax error in /etc/nginx/conf.d/prod.conf)
systemctl start nginx >/dev/null 2>&1 || true

cat << 'EOF' > /etc/motd

=================================================================
  SCENARIO 04: Broken Nginx Config & Port Mismatch
  Goal: Nginx failed to start due to a configuration error, and
  the production site should listen on port 8082 (not 8081).
  Fix /etc/nginx/conf.d/prod.conf and start Nginx so
  http://127.0.0.1:8082 returns PROD_OK.
=================================================================

EOF

exec ttyd -W -p 7681 bash --login

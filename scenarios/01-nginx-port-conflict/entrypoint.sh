#!/bin/bash

# Break the system: start a rogue Python HTTP server on port 80
mkdir -p /tmp/rogue
echo "ERROR: Wrong service on port 80!" > /tmp/rogue/index.html
python3 -m http.server 80 --directory /tmp/rogue >/dev/null 2>&1 &

sleep 1

# Attempt to start nginx (will fail because port 80 is already bound)
systemctl start nginx >/dev/null 2>&1 || true

# Print a helpful welcome banner when the user opens the terminal
cat << 'EOF' > /etc/motd

=================================================================
  SCENARIO 01: Nginx Won't Start (Port Conflict)
  Goal: Nginx is failing to bind to port 80.
  Find what is blocking port 80, stop it, and start Nginx
  so http://127.0.0.1:80 serves the Nginx page.
=================================================================

EOF

exec ttyd -W -p 7681 bash --login

#!/bin/bash

# Check 1: Nginx master/worker process must be running
if ! pgrep -x "nginx" >/dev/null 2>&1; then
  echo "NOT SOLVED: Nginx process is not running."
  exit 1
fi

# Check 2: Port 80 must return HTTP 200 with the Nginx healthy banner
RESPONSE=$(curl -s -w "\n%{http_code}" http://127.0.0.1:80 2>/dev/null)
HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | head -n -1)

if [ "$HTTP_CODE" = "200" ] && echo "$BODY" | grep -q "Nginx is Healthy"; then
  echo "SOLVED: Nginx is running and serving traffic on port 80!"
  exit 0
else
  echo "NOT SOLVED: Port 80 returned HTTP $HTTP_CODE (expected Nginx healthy page)."
  exit 1
fi

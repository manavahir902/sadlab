#!/bin/bash

if ! pgrep -x "nginx" >/dev/null 2>&1; then
  echo "NOT SOLVED: Nginx is not running."
  exit 1
fi

RESPONSE=$(curl -s --max-time 3 -w "\n%{http_code}" http://127.0.0.1:8082 2>/dev/null)
HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | head -n -1)

if [ "$HTTP_CODE" = "200" ] && echo "$BODY" | grep -q "PROD_OK"; then
  echo "SOLVED: Nginx is running and serving PROD_OK on port 8082!"
  exit 0
else
  echo "NOT SOLVED: http://127.0.0.1:8082 returned HTTP $HTTP_CODE."
  exit 1
fi

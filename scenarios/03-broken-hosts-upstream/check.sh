#!/bin/bash

RESPONSE=$(curl -s --max-time 3 -w "\n%{http_code}" http://127.0.0.1:80/api 2>/dev/null)
HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | head -n -1)

if [ "$HTTP_CODE" = "200" ] && echo "$BODY" | grep -q "orders-api"; then
  echo "SOLVED: /api is returning HTTP 200 from the backend!"
  exit 0
else
  echo "NOT SOLVED: http://127.0.0.1:80/api returned HTTP $HTTP_CODE."
  exit 1
fi

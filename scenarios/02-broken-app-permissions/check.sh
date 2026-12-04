#!/bin/bash

RESPONSE=$(curl -s -w "\n%{http_code}" http://127.0.0.1:8080/health 2>/dev/null)
HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | head -n -1)

if [ "$HTTP_CODE" = "200" ] && echo "$BODY" | grep -q "sadservers-api"; then
  echo "SOLVED: /health endpoint is returning HTTP 200 with valid JSON!"
  exit 0
else
  echo "NOT SOLVED: http://127.0.0.1:8080/health returned HTTP $HTTP_CODE."
  exit 1
fi

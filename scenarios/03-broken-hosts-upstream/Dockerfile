FROM debian:bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
    nginx python3 curl procps iproute2 net-tools nano less ca-certificates && \
    curl -fsSL https://github.com/tsl0922/ttyd/releases/download/1.7.7/ttyd.x86_64 -o /usr/local/bin/ttyd && \
    curl -fsSL https://raw.githubusercontent.com/gdraheim/docker-systemctl-replacement/master/files/docker/systemctl3.py -o /usr/local/bin/systemctl && \
    chmod +x /usr/local/bin/ttyd /usr/local/bin/systemctl && \
    ln -sf /usr/local/bin/systemctl /usr/bin/systemctl && \
    rm -rf /var/lib/apt/lists/*

# Backend service runs on 127.0.0.1:9000, Nginx proxies http://127.0.0.1:80/api -> http://api.internal:9000
RUN mkdir -p /opt/api && \
    echo '{"service":"orders-api","status":"healthy"}' > /opt/api/status.json

RUN cat << 'EOF' > /etc/nginx/sites-available/default
server {
    listen 80 default_server;
    location /api {
        proxy_pass http://api.internal:9000/status.json;
    }
}
EOF

COPY entrypoint.sh /entrypoint.sh
COPY check.sh /usr/local/bin/check.sh

RUN chmod +x /entrypoint.sh /usr/local/bin/check.sh

WORKDIR /root
EXPOSE 7681

CMD ["/entrypoint.sh"]

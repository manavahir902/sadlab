FROM debian:bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
    nginx python3 curl procps iproute2 net-tools nano less ca-certificates && \
    curl -fsSL https://github.com/tsl0922/ttyd/releases/download/1.7.7/ttyd.x86_64 -o /usr/local/bin/ttyd && \
    curl -fsSL https://raw.githubusercontent.com/gdraheim/docker-systemctl-replacement/master/files/docker/systemctl3.py -o /usr/local/bin/systemctl && \
    chmod +x /usr/local/bin/ttyd /usr/local/bin/systemctl && \
    ln -sf /usr/local/bin/systemctl /usr/bin/systemctl && \
    rm -rf /var/lib/apt/lists/*

# Create web app directory with broken permissions and missing nginx site link
RUN mkdir -p /var/www/app && \
    echo '{"status":"ok","service":"sadservers-api"}' > /var/www/app/health.json && \
    chmod 000 /var/www/app/health.json && \
    chmod 700 /var/www/app && \
    chown root:root /var/www/app/health.json

RUN cat << 'EOF' > /etc/nginx/sites-available/app.conf
server {
    listen 8080 default_server;
    root /var/www/app;

    location /health {
        alias /var/www/app/health.json;
        default_type application/json;
    }
}
EOF

# Intentionally leave sites-enabled without app.conf symlink
COPY entrypoint.sh /entrypoint.sh
COPY check.sh /usr/local/bin/check.sh

RUN chmod +x /entrypoint.sh /usr/local/bin/check.sh

WORKDIR /root
EXPOSE 7681

CMD ["/entrypoint.sh"]

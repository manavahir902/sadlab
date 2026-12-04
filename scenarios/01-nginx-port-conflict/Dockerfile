FROM debian:bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
    nginx python3 curl procps iproute2 net-tools nano less ca-certificates && \
    curl -fsSL https://github.com/tsl0922/ttyd/releases/download/1.7.7/ttyd.x86_64 -o /usr/local/bin/ttyd && \
    curl -fsSL https://raw.githubusercontent.com/gdraheim/docker-systemctl-replacement/master/files/docker/systemctl3.py -o /usr/local/bin/systemctl && \
    chmod +x /usr/local/bin/ttyd /usr/local/bin/systemctl && \
    ln -sf /usr/local/bin/systemctl /usr/bin/systemctl && \
    rm -rf /var/lib/apt/lists/*

# Create a custom welcome page for Nginx so we know Nginx (not Python) is serving it
RUN echo '<h1>SadLab: Nginx is Healthy!</h1>' > /var/www/html/index.html

COPY entrypoint.sh /entrypoint.sh
COPY check.sh /usr/local/bin/check.sh

RUN chmod +x /entrypoint.sh /usr/local/bin/check.sh

WORKDIR /root
EXPOSE 7681

CMD ["/entrypoint.sh"]

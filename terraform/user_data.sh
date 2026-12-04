#!/bin/bash
set -euxo pipefail

# 1. Add 2GB swap file to prevent OOM kills during container spikes
fallocate -l 2G /swapfile
chmod 600 /swapfile
mkswap /swapfile
swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab

# 2. Update OS and install Docker + Caddy + jq
apt-get update
apt-get install -y ca-certificates curl gnupg jq caddy

install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
chmod a+r /etc/apt/keyrings/docker.gpg

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  tee /etc/apt/sources.list.d/docker.list > /dev/null

apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin

usermod -aG docker ubuntu

# 3. Create isolated zero-egress network for user scenario containers
docker network create --driver bridge --internal sandbox_isolated

# 4. Create app directory structure
mkdir -p /opt/sadservers
chown -R ubuntu:ubuntu /opt/sadservers
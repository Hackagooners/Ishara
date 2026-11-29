#!/bin/sh
# Ships the current commit to desktop-jogfo07 over ssh and (re)starts the stack there.
#   DEEPSEEK_API_KEY=... deploy/desktop/deploy.sh     (key only needed the first time)
set -eu
HOST="${HOST:-desktop-jogfo07}"
DIR="${DIR:-/home/nezar/Hackaton/Ishara}"
cd "$(git rev-parse --show-toplevel)"

ssh "$HOST" "mkdir -p '$DIR'"
git archive --format=tar HEAD | ssh "$HOST" "tar -x -C '$DIR'"
if [ -n "${DEEPSEEK_API_KEY:-}" ]; then
    printf 'DEEPSEEK_API_KEY=%s\n' "$DEEPSEEK_API_KEY" | ssh "$HOST" "umask 077 && cat > '$DIR/.env'"
fi
# A plain `docker compose ...` in $DIR then always includes the desktop overrides.
ssh "$HOST" "cd '$DIR' && touch .env && chmod 600 .env && (grep -q '^COMPOSE_FILE=' .env || echo 'COMPOSE_FILE=docker-compose.yml:deploy/desktop/compose.yml' >> .env)"
ssh "$HOST" "cd '$DIR' && docker compose up -d --build"
echo "deployed $(git rev-parse --short HEAD) to $HOST:$DIR"

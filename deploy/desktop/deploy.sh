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
ssh "$HOST" "cd '$DIR' && docker compose -f docker-compose.yml -f deploy/desktop/compose.yml up -d --build app"
echo "deployed $(git rev-parse --short HEAD) to $HOST:$DIR"

#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
compose_file="${repo_root}/docker-compose.prod.yml"

docker compose -p static-viewers -f "${compose_file}" up -d --build

curl --fail --silent --show-error --max-time 15 \
  -H 'Host: fun.tennisgazelle.com' \
  http://127.0.0.1:8081/ >/dev/null

curl --fail --silent --show-error --max-time 15 \
  https://fun.tennisgazelle.com/card.png >/dev/null

echo "Static Viewers is healthy on Jakku."

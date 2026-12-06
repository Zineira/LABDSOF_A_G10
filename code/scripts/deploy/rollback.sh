#!/bin/sh
# Rollback para uma versão anterior (EN-03.1, ver docs/sprint-b/11-deploy-no-servidor-de-demo.md).
#
#   rollback.sh            mostra as versões guardadas
#   rollback.sh <versão>   volta a pôr essa versão a correr, com as imagens já construídas
#
# Não desfaz migrações: dentro de um sprint, as migrações só acrescentam (ADR-008), por
# isso a versão anterior continua a funcionar com a base de dados atual.
set -eu

base=${LOSTFOUND_HOME:-/srv/lostfound}

if [ $# -eq 0 ]; then
  echo "Versões guardadas (a última é a atual):"
  awk '{print $2}' "$base/releases.log" | tail -n 5
  exit
fi

release=$1
dir=$base/releases/$release/code
[ -d "$dir" ] || { echo "rollback: a versão $release já não está guardada; faz deploy desse commit" >&2; exit 1; }

ln -sfn "$base/shared/.env" "$dir/.env"
cd "$dir"
export RELEASE="$release"
compose="docker compose -f docker-compose.yml -f docker-compose.prod.yml"

$compose up -d --no-build --remove-orphans
$compose up -d --no-build --wait --wait-timeout 600 proxy worker

ln -sfn "$base/releases/$release" "$base/current"
echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) $release" >>"$base/releases.log"
echo "rollback: $release em produção"

#!/bin/sh
# Deploy de uma versão no servidor (EN-03.1, ver docs/sprint-b/11-deploy-no-servidor-de-demo.md).
#
#   deploy.sh <versão>
#
# O código da versão (normalmente o commit) já tem de estar em
# /srv/lostfound/releases/<versão>; o workflow de deploy copia-o. O script constrói as
# imagens marcadas com a versão, arranca tudo (as migrações correm antes da api) e só no
# fim aponta /srv/lostfound/current para esta versão. Se o build falhar, nada muda; se a
# versão nova não ficar saudável, volta à anterior (rollback.sh) e termina com erro.
set -eu

release=${1:?uso: deploy.sh <versão>}
base=${LOSTFOUND_HOME:-/srv/lostfound}
dir=$base/releases/$release/code
keep=${RELEASES_KEEP:-5}

[ -d "$dir" ] || { echo "deploy: não existe $dir" >&2; exit 1; }
[ -f "$base/shared/.env" ] || { echo "deploy: falta $base/shared/.env" >&2; exit 1; }

# A configuração e os segredos do servidor ficam fora do git, em shared/.env.
ln -sfn "$base/shared/.env" "$dir/.env"

cd "$dir"
export RELEASE="$release"
compose="docker compose -f docker-compose.yml -f docker-compose.prod.yml"

echo "deploy: a construir $release"
$compose build
echo "deploy: a arrancar $release"
# O proxy depende da web, a web da api e a api das migrações: se o proxy e o worker
# ficarem saudáveis, a versão está a funcionar.
if ! { $compose up -d --remove-orphans && $compose up -d --wait --wait-timeout 600 proxy worker; }; then
  previous=$(basename "$(readlink "$base/current" 2>/dev/null || true)")
  if [ -n "$previous" ] && [ "$previous" != "$release" ]; then
    echo "deploy: $release não arrancou; a voltar a $previous" >&2
    sh "$base/current/code/scripts/deploy/rollback.sh" "$previous" || true
  fi
  echo "deploy: $release falhou" >&2
  exit 1
fi

ln -sfn "$base/releases/$release" "$base/current"
echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) $release" >>"$base/releases.log"
echo "deploy: $release em produção"

# Guarda as últimas versões (código e imagens) para o rollback; apaga as outras.
recent=$(awk '{print $2}' "$base/releases.log" | tail -n "$keep")
for path in "$base"/releases/*/; do
  old=$(basename "$path")
  echo "$recent" | grep -qx "$old" && continue
  rm -rf "$path"
  for image in web api worker migrate; do
    docker image rm "lostfound-$image:$old" >/dev/null 2>&1 || true
  done
  echo "deploy: apagada a versão antiga $old"
done

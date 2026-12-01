#!/usr/bin/env bash
set -Eeuo pipefail

: "${STRAPI_URL:?Set STRAPI_URL}"
: "${STRAPI_API_TOKEN:?Set the read-only server API token}"
: "${PUBLIC_SITE_URL:?Set PUBLIC_SITE_URL}"
: "${PUBLIC_CMS_ADMIN_URL:?Set PUBLIC_CMS_ADMIN_URL}"

cd "${KUBTEL_SITE_SOURCE:-/opt/kubtel-source}"
git diff --quiet HEAD -- .
commit="$(git rev-parse HEAD)"
compose_file="${KUBTEL_SITE_COMPOSE:-/opt/kubtel-site/compose.production.yml}"

exec 9>/run/lock/kubtel-cms-publish.lock
flock -n 9 || exit 0

npm run cms:export
snapshot_hash="$(sha256sum .cms-build/content.json)"
fingerprint="$(
  printf '%s\0' "$commit" "$snapshot_hash" "$PUBLIC_SITE_URL" "$PUBLIC_CMS_ADMIN_URL" \
    "${PUBLIC_YANDEX_METRIKA_ID:-}" | sha256sum
)"
image="kubtel:cms-${fingerprint%% *}"
previous="$(docker inspect --format '{{.Config.Image}}' kubtel-site 2>/dev/null || true)"

if [[ "$previous" == "$image" ]] && curl -fsS http://127.0.0.1:4321/api/health.json >/dev/null; then
  exit 0
fi

if ! docker image inspect "$image" >/dev/null 2>&1; then
  docker build --tag "$image" \
    --build-arg KUBTEL_CMS_SNAPSHOT=true \
    --build-arg PUBLIC_SITE_URL="$PUBLIC_SITE_URL" \
    --build-arg PUBLIC_CMS_ADMIN_URL="$PUBLIC_CMS_ADMIN_URL" \
    --build-arg PUBLIC_YANDEX_METRIKA_ID="${PUBLIC_YANDEX_METRIKA_ID:-}" \
    --label "org.opencontainers.image.revision=$commit" .
fi

launch() {
  KUBTEL_IMAGE="$1" docker compose -p kubtel-site -f "$compose_file" \
    up -d --no-build --pull never --wait --wait-timeout 120 kubtel
}

if ! launch "$image"; then
  if [[ -n "$previous" && "$previous" != "$image" ]]; then
    launch "$previous"
  fi
  exit 1
fi
printf 'Опубликована сборка %s\n' "$image"

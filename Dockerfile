# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN --mount=type=cache,id=kubtel-npm-build,target=/root/.npm \
    npm ci --no-audit --no-fund --legacy-peer-deps

# The Astro compiler's Linux x64 binary can crash on older VM CPU models.
# Install the lockfile's WASI compiler in isolation on those hosts.
RUN --mount=type=cache,id=kubtel-npm-build,target=/root/.npm \
    if [ "$(uname -m)" = x86_64 ] && ! grep -qw avx2 /proc/cpuinfo; then \
      set -e; \
      mkdir -p /tmp/astro-wasi; \
      cp package.json package-lock.json /tmp/astro-wasi/; \
      npm ci --prefix /tmp/astro-wasi --cpu=wasm32 --omit=dev --no-audit --no-fund --legacy-peer-deps; \
      mv node_modules/@astrojs/compiler-binding-linux-x64-gnu /tmp/astro-wasi/native-binding; \
      ln -s /tmp/astro-wasi/node_modules/@astrojs/compiler-binding-wasm32-wasi \
        node_modules/@astrojs/compiler-binding-wasm32-wasi; \
      node -e 'import("@astrojs/compiler-binding").catch(error => { console.error(error); process.exitCode = 1; })'; \
    fi

COPY . .
ARG PUBLIC_SITE_URL
ARG PUBLIC_BASE_PATH=/
ARG PUBLIC_CMS_ADMIN_URL
ARG PUBLIC_YANDEX_METRIKA_ID
ARG KUBTEL_CMS_SNAPSHOT=false
RUN if [ "$KUBTEL_CMS_SNAPSHOT" = "true" ]; then \
      test -n "$PUBLIC_SITE_URL" && test -n "$PUBLIC_CMS_ADMIN_URL" && \
      node scripts/cms-content.mjs apply .cms-build/content.json && npm run build:site; \
    else npm run build; \
    fi

FROM node:22-bookworm-slim AS runtime

ARG KUBTEL_CMS_SNAPSHOT=false
LABEL ru.kubtel.cms-snapshot=$KUBTEL_CMS_SNAPSHOT

ENV NODE_ENV=production \
    KUBTEL_CMS_SNAPSHOT=$KUBTEL_CMS_SNAPSHOT \
    HOST=0.0.0.0 \
    PORT=4321 \
    LEAD_OUTBOX_DIR=/var/lib/kubtel-site/lead-outbox

WORKDIR /app

RUN groupadd --system kubtel \
    && useradd --system --gid kubtel --home-dir /app --no-create-home kubtel \
    && mkdir -p /var/lib/kubtel-site/lead-outbox \
    && chown -R kubtel:kubtel /app /var/lib/kubtel-site

COPY package.json package-lock.json ./
RUN --mount=type=cache,id=kubtel-npm-runtime,target=/root/.npm \
    npm ci --omit=dev --no-audit --no-fund --legacy-peer-deps \
    && chown -R kubtel:kubtel /app

COPY --from=build --chown=kubtel:kubtel /app/dist ./dist

USER kubtel
EXPOSE 4321

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:4321/api/health.json').then((response) => { if (!response.ok) process.exit(1); }).catch(() => process.exit(1))"

CMD ["node", "./dist/server/entry.mjs"]

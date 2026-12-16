# Builds Yamouri into a Docker image, for a server where the other apps run in Docker behind Traefik
# (the owner's Hostinger VPS). See deploy/VPS.md, "VPS with Traefik (Docker)".
#
# .env.local must sit next to this file when building: Next.js builds the NEXT_PUBLIC_* values into the site,
# and reads the other settings from the same file when it starts.

FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app ./
USER node
EXPOSE 3000
# No "-H": the app listens on every address inside the container (Traefik reaches it on the Docker network)
# while Next.js still calls itself "localhost", so the language rewrite (/ -> /ar-MA) works.
# Never "-H 127.0.0.1": that makes the rewrite loop (see CLAUDE.md, Gotchas).
CMD ["node_modules/.bin/next", "start", "-p", "3000"]

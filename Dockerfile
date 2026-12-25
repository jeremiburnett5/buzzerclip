# The public view-only demo. Holds only made-up data, built fresh here.
FROM node:24-trixie-slim AS build
# FFmpeg 7 draws the sample game. better-sqlite3 ships ready-made, so install scripts (which would compile it again) are skipped.
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run seed
ENV TAPD_DEMO=1 NEXT_TELEMETRY_DISABLED=1
RUN npm run build && npm prune --omit=dev --ignore-scripts && rm -rf .next/cache

FROM node:24-trixie-slim
WORKDIR /app
ENV NODE_ENV=production TAPD_DEMO=1 NEXT_TELEMETRY_DISABLED=1
COPY --from=build --chown=node:node /app ./
USER node
CMD ["node", "scripts/demo-server.mjs"]

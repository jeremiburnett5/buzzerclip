# The public view-only demo. Holds only made-up data, built fresh here.
FROM node:24-trixie-slim AS build
# FFmpeg 7 draws the sample game. better-sqlite3 ships ready-made, so install scripts (which would compile it again) are skipped.
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
# The demo branch carries ready-made sample data, so its links stay the same. Without it, a fresh sample is drawn.
RUN if [ -d demo-data ]; then rm -rf data && mv demo-data data && mkdir -p data/live data/tmp; else npm run seed; fi
ENV TAPD_DEMO=1 READ_ONLY_DEMO=true NEXT_TELEMETRY_DISABLED=1
RUN npm run build && npm prune --omit=dev --ignore-scripts && rm -rf node_modules/onnxruntime-node/bin/*/darwin node_modules/onnxruntime-node/bin/*/win32 .next/cache

FROM node:24-trixie-slim
WORKDIR /app
ENV NODE_ENV=production TAPD_DEMO=1 READ_ONLY_DEMO=true NEXT_TELEMETRY_DISABLED=1
COPY --from=build --chown=node:node /app ./
USER node
CMD ["node", "scripts/demo-server.mjs"]

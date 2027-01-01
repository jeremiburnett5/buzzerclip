# The public view-only demo. Holds only made-up data, built fresh here.
FROM node:24-trixie-slim AS build
# better-sqlite3 ships ready-made, so install scripts (which would compile it again) are skipped.
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
# The sample team comes from the sample folder, with fixed ids, so its links stay the same on every build.
RUN rm -rf data demo-data && npm run seed
ENV TAPD_DEMO=1 READ_ONLY_DEMO=true NEXT_TELEMETRY_DISABLED=1
RUN npm run build && npm prune --omit=dev --ignore-scripts && rm -rf node_modules/onnxruntime-node/bin/*/darwin node_modules/onnxruntime-node/bin/*/win32 .next/cache

FROM node:24-trixie-slim
WORKDIR /app
ENV NODE_ENV=production TAPD_DEMO=1 READ_ONLY_DEMO=true NEXT_TELEMETRY_DISABLED=1
COPY --from=build --chown=node:node /app ./
USER node
CMD ["node", "scripts/demo-server.mjs"]

# VoiceDukaan Multi-Stage Production Dockerfile
FROM node:24-slim AS builder

WORKDIR /app

# Copy dependency manifests and lockfile first for clean layer caching
COPY package.json package-lock.json ./
RUN npm ci

# Copy source and build client (Vite) + server (tsc)
COPY tsconfig.json tsconfig.server.json vite.config.ts postcss.config.js index.html ./
COPY shared ./shared
COPY server ./server
COPY src ./src

RUN npm run build

# Production Runtime Image
FROM node:24-slim AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV DB_PATH=/app/data/voicedukaan.db

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist

RUN mkdir -p /app/data

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/server/server/index.js"]

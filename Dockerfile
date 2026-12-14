# Stage 1: Build Frontend
FROM node:24-alpine AS client-builder
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# Stage 2: Production Server
FROM node:24-alpine
WORKDIR /app/server

ENV NODE_ENV=production
ENV PORT=4000
ENV DATA_DIR=/app/storage/data
ENV UPLOADS_DIR=/app/storage/uploads/cvs

COPY server/package*.json ./
RUN npm ci --omit=dev

COPY server/src ./src
COPY --from=client-builder /app/client/dist /app/client/dist

RUN mkdir -p /app/storage/data /app/storage/uploads/cvs

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:4000/api/health || exit 1

CMD ["node", "src/index.js"]

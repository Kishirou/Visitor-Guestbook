# Build from the repository root:  docker build -f deploy/docker/Dockerfile -t guestbook .
# Stage 1 builds the React app (repo root) into server/public.
FROM node:22-slim AS web
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html vite.config.ts tsconfig.json ./
COPY public/ ./public/
COPY src/ ./src/
RUN mkdir -p server && npm run build

FROM node:22-slim
ENV NODE_ENV=production PORT=8080
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY server/ ./
RUN rm -rf tests public
COPY --from=web /src/server/public ./public
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:8080/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/index.js"]

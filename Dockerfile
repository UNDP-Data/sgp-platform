# UNDP SGP Backend: demonstration build (synthetic data, placeholder integrations).
# One container serves the interface, the application API, the data API and the MCP endpoint.
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787 SGP_CORE_DATABASE=/data/demo.sqlite SGP_DEMO_RESET_HOURS=24
COPY --from=build /app /app
RUN mkdir -p /data && chown -R node:node /data /app
USER node
EXPOSE 8787
# SGP_DEMO_PASSCODE must be set by the host; without it the demonstration is open to anyone with the link.
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8787)+'/api/core/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "--import", "tsx", "rebuild/server/index.ts"]

# Builds Slate as one image: Express serves the API and the built client.

# 1. Test and build with all packages. A failing test stops the build.
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY client/package.json client/
# Without scripts: the only one installs the Git hooks.
RUN npm ci --ignore-scripts
COPY . .
# Two at a time: every database test starts its own PostgreSQL, and Docker may have little memory.
RUN npm test -- --maxWorkers=2
# The login page of this image offers the demo account, which is created at the first start.
RUN VITE_DEMO_LOGIN=true npm run build

# 2. Only the packages the running server needs.
FROM node:24-slim AS packages
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci --ignore-scripts --omit=dev --workspace=@slate/server --workspace=@slate/shared

# 3. The image that runs, as a user without special rights.
FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=packages /app ./
COPY --from=build /app/shared/dist shared/dist
COPY --from=build /app/server/dist server/dist
COPY --from=build /app/client/dist client/dist
COPY docker-start.sh ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=60s --timeout=3s --start-period=30s --start-interval=1s \
  CMD ["node", "-e", "fetch('http://localhost:' + (process.env.PORT || 3000)).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["sh", "docker-start.sh"]

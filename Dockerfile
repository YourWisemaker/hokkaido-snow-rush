# The whole game in one container, for playing at home: docker run --rm -p 8080:8080 ghcr.io/yourwisemaker/hokkaido-snow-rush
# Everything is built on the machine's own processor. The last stage only copies, so it needs no emulator for the other one.
FROM --platform=$BUILDPLATFORM node:24-slim AS build
WORKDIR /app
COPY . .
RUN npm ci --no-audit --no-fund && VITE_SERVER=/ npm run build -w web
RUN npm ci --omit=dev -w server --no-audit --no-fund

# The same version as in .bun-version
FROM oven/bun:1.4.5-alpine
LABEL org.opencontainers.image.source=https://github.com/YourWisemaker/hokkaido-snow-rush \
      org.opencontainers.image.description="Hokkaido Snow Rush, a 3D skiing game for the browser, with its race server" \
      org.opencontainers.image.licenses=MIT
WORKDIR /app
COPY --from=build /app/package.json /app/LICENSE ./
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/packages/sim packages/sim
COPY --from=build /app/apps/server apps/server
COPY --from=build /app/apps/web/dist site
# ORIGINS: the addresses the game is opened at. Another port or another device needs its own.
ENV PORT=8080 SITE=/app/site ORIGINS=http://localhost:8080,http://127.0.0.1:8080
USER bun
EXPOSE 8080
CMD ["bun", "apps/server/src/index.ts"]

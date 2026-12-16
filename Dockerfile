FROM node:26-bookworm-slim AS build
WORKDIR /app
RUN npm install -g pnpm@12.29.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build && test -s dist/art/tide-relay.webp && test -s dist/score/aurora-run.mp3 && CI=true pnpm prune --prod

FROM node:26-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/src ./src
COPY package.json server.ts rooms.ts raceRooms.ts matchmaker.ts ./
USER node
CMD ["node", "--import", "tsx", "server.ts"]

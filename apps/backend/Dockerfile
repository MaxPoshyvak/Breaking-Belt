FROM oven/bun:1.5.0-alpine AS build
WORKDIR /app
COPY . .
RUN bun install --frozen-lockfile --filter backend
RUN bunx turbo run build --filter=backend

FROM node:22-alpine
WORKDIR /app
COPY --from=build /app .
WORKDIR /app/apps/backend
USER node
EXPOSE 4000
CMD ["node", "dist/main"]

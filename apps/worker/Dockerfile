FROM oven/bun:1.5.0-alpine
WORKDIR /app
COPY . .
RUN bun install --frozen-lockfile --filter worker
RUN bunx turbo run build --filter=worker^...
WORKDIR /app/apps/worker
USER bun
CMD ["bun", "src/main.ts"]

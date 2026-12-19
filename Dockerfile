# Multi-stage production Dockerfile for Ale Dental (Next.js + Prisma)
FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Page collection initializes auth. Keep temporary values in the builder only.
ENV DATABASE_URL="postgresql://build:build@127.0.0.1:5432/ale_dental?schema=public"
RUN BETTER_AUTH_SECRET="$(node -p 'require("node:crypto").randomBytes(32).toString("hex")')" \
    BETTER_AUTH_URL=http://localhost:3000 npm run build

FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json
COPY --from=builder --chown=nextjs:nodejs /app/package-lock.json ./package-lock.json
COPY --from=builder --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/.next ./.next
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder --chown=nextjs:nodejs /app/next.config.ts ./next.config.ts
COPY --from=builder --chown=nextjs:nodejs /app/src/generated ./src/generated
COPY --from=builder --chown=nextjs:nodejs /app/tsconfig.json ./tsconfig.json
COPY --from=builder --chown=nextjs:nodejs /app/src/server/lab/branch-price-list.ts ./src/server/lab/
COPY --from=builder --chown=nextjs:nodejs /app/src/features/workspace/medimaster-test-catalog.ts ./src/features/workspace/
COPY --from=builder --chown=nextjs:nodejs /app/src/data ./src/data

RUN mkdir -p /app/private /app/src/data \
  && chown -R nextjs:nodejs /app/private /app/src/data /app/.next

USER nextjs
# Fail the build if restrictive host permissions make migration files unreadable.
RUN node -e 'const fs=require("node:fs"); fs.readFileSync("prisma/schema.prisma"); for (const dir of fs.readdirSync("prisma/migrations")) { const file="prisma/migrations/"+dir+"/migration.sql"; if(fs.existsSync(file)) fs.readFileSync(file); }'
EXPOSE 3000

CMD ["npx", "next", "start", "-H", "0.0.0.0", "-p", "3000"]

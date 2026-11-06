FROM node:25-alpine
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/prisma.config.ts apps/api/
# O postinstall roda `prisma generate`, que precisa do schema.
COPY apps/api/prisma apps/api/prisma
RUN npm ci --workspace @mesaon/api --include-workspace-root

COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api

EXPOSE 3333
# Aplica migrações pendentes antes de subir a API.
CMD ["sh", "-c", "npx -w @mesaon/api prisma migrate deploy && npm run start -w @mesaon/api"]

FROM node:25-alpine
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
RUN npm ci --workspace @mesaon/api --include-workspace-root=false

COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api

EXPOSE 3333
CMD ["npm", "run", "start", "-w", "@mesaon/api"]

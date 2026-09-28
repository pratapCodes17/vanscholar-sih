# Production image for a self-hosted VanScholar deployment. Database migrations
# are deliberately run as a separate, auditable release step (see docs/DEPLOYMENT.md).
FROM node:20-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM dependencies AS build
COPY . .
RUN npx prisma generate && npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
RUN addgroup --system --gid 1001 vanscholar && adduser --system --uid 1001 nextjs
COPY --from=build --chown=nextjs:vanscholar /app/node_modules ./node_modules
COPY --from=build --chown=nextjs:vanscholar /app/.next ./.next
COPY --from=build --chown=nextjs:vanscholar /app/package.json ./package.json
COPY --from=build --chown=nextjs:vanscholar /app/prisma ./prisma
USER nextjs
EXPOSE 3000
CMD ["npm", "run", "start"]

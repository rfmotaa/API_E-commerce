FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
ENV NODE_ENV=production
USER node

CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]

ARG NODE_VERSION=26

FROM node:${NODE_VERSION}-alpine

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=10000

# Сначала файлы зависимостей: слой с пакетами кешируется
COPY package*.json ./
RUN npm ci --omit=dev

# Затем весь остальной код
COPY . .

EXPOSE 10000

# Запуск не от root
USER node

CMD ["node", "app.js"]
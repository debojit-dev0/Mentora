FROM node:22-slim AS build
WORKDIR /app
COPY client/package*.json client/
RUN npm --prefix client install
COPY client client
RUN npm --prefix client run build

FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY server server
COPY --from=build /app/client/dist client/dist
CMD ["node", "server/index.js"]

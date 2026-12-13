FROM node:22-slim AS build
WORKDIR /app
COPY client/package*.json client/
RUN npm --prefix client install
COPY client client
# Optional public URL for the canonical link, link-preview image and sitemap (see README).
ARG SITE_URL=""
RUN SITE_URL="$SITE_URL" npm --prefix client run build

FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY server server
COPY --from=build /app/client/dist client/dist
CMD ["node", "server/index.js"]

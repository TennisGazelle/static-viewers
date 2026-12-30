FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ENV VITE_BASE_PATH=/ SITE_URL=https://fun.tennisgazelle.com
RUN npm run build

FROM caddy:2-alpine
COPY --from=build /app/dist /srv/site
COPY deploy/Caddyfile /etc/caddy/Caddyfile

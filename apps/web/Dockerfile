# syntax=docker/dockerfile:1.7
# Image de l'interface web : build Vite, puis Nginx non root.

# --- Étape 1 : générer le client API et construire l'interface ----------------
FROM node:26.12.1-alpine3.24 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY . .
# « prebuild » génère le client TypeScript depuis les contrats OpenAPI de ./openapi
RUN npm run build

# --- Étape 2 : servir les fichiers ----------------------------------------------
FROM nginxinc/nginx-unprivileged:1.30.6-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080

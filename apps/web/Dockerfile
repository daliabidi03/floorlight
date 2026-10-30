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
# Fichiers texte compressés d'avance (gzip -9) : Nginx sert la version .gz aux navigateurs qui
# l'acceptent (gzip_static), sans compresser à chaque requête. Les polices woff2 le sont déjà.
RUN find dist -type f \( -name '*.js' -o -name '*.css' -o -name '*.html' -o -name '*.svg' \
    -o -name '*.json' -o -name '*.woff' -o -name '*.ttf' \) -exec gzip -9 -k {} +

# --- Étape 2 : servir les fichiers ----------------------------------------------
FROM nginxinc/nginx-unprivileged:1.30.6-alpine
# OpenSSL pour générer le certificat HTTPS autosigné au premier démarrage ; dossier des certificats
# appartenant à l'utilisateur non root de l'image (uid 101)
USER root
RUN apk add --no-cache openssl \
    && mkdir -p /etc/nginx/certs \
    && chown 101:101 /etc/nginx/certs
USER 101
# Modèle de configuration : ${WEB_HTTPS_PORT}, ${HSTS_MAX_AGE} et ${NGINX_LOCAL_RESOLVERS} remplacés
# au démarrage par l'image
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --chmod=755 docker/40-self-signed-certificate.sh /docker-entrypoint.d/40-self-signed-certificate.sh
COPY --from=build /app/dist /usr/share/nginx/html
# NGINX_ENTRYPOINT_LOCAL_RESOLVERS : l'image lit les serveurs DNS du conteneur (/etc/resolv.conf)
# dans NGINX_LOCAL_RESOLVERS, pour que Nginx résolve le gateway pendant son fonctionnement
ENV WEB_HTTPS_PORT=5443 \
    HSTS_MAX_AGE=0 \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
EXPOSE 8080 8443

#!/bin/sh
# Certificat autosigné pour servir l'interface en HTTPS en local (SEC-03, ADR-005 §3).
# Généré une seule fois, au premier démarrage, dans le volume /etc/nginx/certs : la clé privée ne
# quitte jamais le conteneur et n'est jamais dans git ni dans l'image.
set -eu

CERT_DIR=/etc/nginx/certs
if [ -s "$CERT_DIR/localhost.crt" ] && [ -s "$CERT_DIR/localhost.key" ]; then
  exit 0
fi

openssl req -x509 -nodes -days 825 \
  -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 \
  -keyout "$CERT_DIR/localhost.key" -out "$CERT_DIR/localhost.crt" \
  -subj "/CN=localhost/O=Floorlight (local)" \
  -addext "subjectAltName=DNS:localhost,IP:127.0.0.1,IP:::1" 2>/dev/null
chmod 600 "$CERT_DIR/localhost.key"
echo "Certificat HTTPS autosigné créé pour localhost (valable 825 jours)."

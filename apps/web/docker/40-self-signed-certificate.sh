#!/bin/sh
# Certificat HTTPS de l'interface en local (SEC-03, ADR-005 §3).
# 1. Le certificat de « task cert » (mkcert), monté en lecture seule dans /etc/nginx/local-certs,
#    est utilisé s'il existe : le navigateur le reconnaît, sans avertissement.
# 2. Sinon (CI, mkcert absent), un certificat autosigné est généré une seule fois, au premier
#    démarrage. La clé privée ne quitte jamais le conteneur et n'est jamais dans git ni dans l'image.
set -eu

CERT_DIR=/etc/nginx/certs
LOCAL_CERT_DIR=/etc/nginx/local-certs

if [ -s "$LOCAL_CERT_DIR/localhost.crt" ] && [ -s "$LOCAL_CERT_DIR/localhost.key" ]; then
  if [ -r "$LOCAL_CERT_DIR/localhost.key" ]; then
    cp "$LOCAL_CERT_DIR/localhost.crt" "$CERT_DIR/localhost.crt"
    cp "$LOCAL_CERT_DIR/localhost.key" "$CERT_DIR/localhost.key"
    chmod 600 "$CERT_DIR/localhost.key"
    echo "Certificat HTTPS local (mkcert) utilisé pour localhost."
    exit 0
  fi
  echo "Certificat HTTPS local présent mais clé illisible par le conteneur : relancez « task cert »." >&2
fi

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

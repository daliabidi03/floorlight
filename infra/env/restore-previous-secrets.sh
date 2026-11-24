#!/bin/sh
# Retour arrière de « task env:rotate » (EXT-240, ADR-107 D8) : infra/env/restore-previous-secrets.sh
# ~/Floorlight-retour/env-avant-<instant>.enc. À réserver à une panne : il remet en service les
# valeurs de l'ancien .env, publiques si c'étaient celles de .env.example.
#
# 1. déchiffre la copie (phrase de passe du trousseau) dans un fichier 600 effacé à la fin ;
# 2. remet les rôles PostgreSQL et les huit secrets de .env à leurs anciennes valeurs (une transaction) ;
# 3. remet l'ancienne paire de clés des jetons ;
# 4. redémarre les conteneurs un par un, remet le mot de passe de Grafana ;
# 5. les comptes de démonstration reprennent leur ancien mot de passe par l'API, puis les clients
#    synthétiques (même hachage recopié).
set -eu
cd "$(dirname "$0")/../.."
copy="$1"
stamp="$(basename "$copy" .enc)"
previous="$(mktemp)"
trap 'rm -f "$previous"' EXIT
chmod 600 "$previous"
PASSPHRASE="$(security find-generic-password -s floorlight-env-retour -a "$stamp" -w)"
export PASSPHRASE
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in "$copy" -out "$previous" -pass env:PASSPHRASE
unset PASSPHRASE

new_demo_password="$(grep '^DEMO_ACCOUNTS_PASSWORD=' .env | cut -d= -f2-)"
new_synthetic_hash="$(echo "SELECT password_hash FROM core.users WHERE is_demo AND status <> 'DELETED'
  GROUP BY password_hash ORDER BY count(*) DESC LIMIT 1;" | docker compose exec -T postgres sh -c \
  'psql -X -q -t -A -U "$POSTGRES_USER" -d "$POSTGRES_DB"')"

# Code 3 : rien à remettre (déjà les anciennes valeurs) ; toute autre erreur arrête tout
status=0
uv run -q --no-project --python 3.14 python infra/env/rotate_example_secrets.py restore "$previous" || status=$?
if [ "$status" -ne 0 ] && [ "$status" -ne 3 ]; then
  exit "$status"
fi
sed -i '' '/^JWT_SIGNING_KEY=/d;/^JWT_PUBLIC_KEY=/d' .env
grep -E '^(JWT_SIGNING_KEY|JWT_PUBLIC_KEY)=' "$previous" >> .env

for service in postgres redis core-api gateway $(docker compose config --services | grep -vxE 'postgres|redis|core-api|gateway'); do
  docker compose up -d --no-deps --no-build --wait "$service" > /dev/null
  echo "Redémarré si besoin : $service"
done
docker compose exec -T grafana sh -c 'grafana cli admin reset-admin-password "$GF_SECURITY_ADMIN_PASSWORD"' > /dev/null

DEMO_ACCOUNTS_PASSWORD="$(grep '^DEMO_ACCOUNTS_PASSWORD=' .env | cut -d= -f2-)"
OLD_DEMO_ACCOUNTS_PASSWORD="$new_demo_password"
export DEMO_ACCOUNTS_PASSWORD OLD_DEMO_ACCOUNTS_PASSWORD
if [ "$DEMO_ACCOUNTS_PASSWORD" != "$OLD_DEMO_ACCOUNTS_PASSWORD" ]; then
  changed="$(docker compose exec -T -e DEMO_ACCOUNTS_PASSWORD -e OLD_DEMO_ACCOUNTS_PASSWORD \
    market-engine python - < infra/scripts/change_demo_passwords.py)"
  printf '%s\n' "$changed" | grep -v '^FIRST_CLIENT_ID='
  first_client_id="$(printf '%s\n' "$changed" | sed -n 's/^FIRST_CLIENT_ID=//p')"
  docker compose exec -T postgres sh -c 'psql -X -q -v ON_ERROR_STOP=1 -v first_client_id="$1" -v old_hash="$2" -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
    sh "$first_client_id" "$new_synthetic_hash" < infra/scripts/copy_synthetic_password_hash.sql
fi
echo "Ancien .env remis en service."

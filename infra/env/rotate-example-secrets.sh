#!/bin/sh
# Remplace les secrets restés à leur valeur d'exemple publiée, et la paire de clés des jetons
# (EXT-240, ADR-107 D8, AUD-02). `task env:rotate`, en développement, plateforme démarrée, sur macOS.
#
# Rien n'est jamais affiché ni écrit hors de .env, sauf la copie chiffrée de l'ancien .env :
#   ~/Floorlight-retour/env-avant-<instant>.enc, dont la phrase de passe est dans le trousseau de macOS
#   (service « floorlight-env-retour », compte « env-avant-<instant> »).
# Retour arrière : infra/env/restore-previous-secrets.sh <copie chiffrée> (ADR-107 D8). Il remet aussi
# les valeurs publiques de .env.example : à réserver à une panne.
#
# Rejouable : sans secret à sa valeur d'exemple, il s'arrête avant de toucher à quoi que ce soit.
# Conséquences voulues : la nouvelle paire de clés des jetons déconnecte tout le monde (il faut se
# reconnecter) ; entre le changement des rôles et la fin du redémarrage des conteneurs (environ cinq
# minutes, un par un), les services pas encore redémarrés voient leurs connexions refusées.
#
# Limites connues (relecture n° 2) : pendant un instant, la phrase de passe passe dans les arguments
# de « security » et le mot de passe de Grafana dans ceux de « grafana cli » (visibles par ps) ; la
# copie chiffrée vaut la protection du trousseau de la session.
set -eu
cd "$(dirname "$0")/../.."

if ! grep -q '^APP_ENV=development' .env; then
  echo "Réservé au développement (APP_ENV=development dans .env)." >&2
  exit 1
fi

psql_core() {
  docker compose exec -T postgres sh -c 'psql -X -q -t -A -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" "$@"' sh "$@"
}

# Rien à faire si aucun des huit secrets n'est à sa valeur d'exemple (ni copie, ni nouvelle paire de clés)
if ! uv run -q --no-project --python 3.14 python - <<'PYTHON'
import sys
from pathlib import Path
sys.path.insert(0, "infra/env")
from rotate_example_secrets import EXAMPLE_FILE, ENV_FILE, ROTATED, values_of
current, example = values_of(ENV_FILE), values_of(EXAMPLE_FILE)
sys.exit(0 if any(current.get(name) == example.get(name) for name in ROTATED) else 1)
PYTHON
then
  echo "Aucun secret à sa valeur d'exemple : rien à changer."
  exit 0
fi

# 0. Copie chiffrée de l'ancien .env, hors du dépôt, et vérification qu'elle se relit
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
backup_dir="$HOME/Floorlight-retour"
mkdir -p "$backup_dir"
chmod 700 "$backup_dir"
copy="$backup_dir/env-avant-$stamp.enc"
PASSPHRASE="$(openssl rand -base64 32)"
export PASSPHRASE
security add-generic-password -U -a "env-avant-$stamp" -s floorlight-env-retour -w "$PASSPHRASE"
openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -in .env -out "$copy" -pass env:PASSPHRASE
chmod 600 "$copy"
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in "$copy" -pass env:PASSPHRASE | cmp -s - .env
unset PASSPHRASE
echo "Copie chiffrée de l'ancien .env : $copy (trousseau : floorlight-env-retour / env-avant-$stamp)"

# L'ancien mot de passe des comptes de démonstration est la valeur d'exemple publiée ; l'ancien hachage
# commun des clients synthétiques est celui du plus grand nombre (un seul hachage pour tous)
old_demo_password="$(grep '^DEMO_ACCOUNTS_PASSWORD=' .env.example | cut -d= -f2-)"
old_synthetic_hash="$(echo "SELECT password_hash FROM core.users WHERE is_demo AND status <> 'DELETED'
  GROUP BY password_hash ORDER BY count(*) DESC LIMIT 1;" | psql_core)"

# 1. Les huit secrets d'exemple, et les rôles PostgreSQL déjà créés dans le volume
uv run -q --no-project --python 3.14 python infra/env/rotate_example_secrets.py

# 2. Une nouvelle paire de clés des jetons : le générateur ajoute les clés qui manquent
sed -i '' '/^JWT_SIGNING_KEY=/d;/^JWT_PUBLIC_KEY=/d' .env
task env

# 3. Les conteneurs, un par un : base et Redis d'abord, puis ceux qui s'y connectent. Compose ne
#    recrée que ceux dont la configuration a changé ; aucun volume n'est touché
for service in postgres redis core-api gateway $(docker compose config --services | grep -vxE 'postgres|redis|core-api|gateway'); do
  docker compose up -d --no-deps --no-build --wait "$service" > /dev/null
  echo "Redémarré si besoin : $service"
done

# 4. Grafana garde son mot de passe d'administrateur dans son volume : il est remis à celui de .env
docker compose exec -T grafana sh -c 'grafana cli admin reset-admin-password "$GF_SECURITY_ADMIN_PASSWORD"' > /dev/null
echo "Grafana : mot de passe d'administrateur remis à celui de .env"

# 5. Les comptes de démonstration changent leur mot de passe par l'API ; puis les clients synthétiques
DEMO_ACCOUNTS_PASSWORD="$(grep '^DEMO_ACCOUNTS_PASSWORD=' .env | cut -d= -f2-)"
OLD_DEMO_ACCOUNTS_PASSWORD="$old_demo_password"
export DEMO_ACCOUNTS_PASSWORD OLD_DEMO_ACCOUNTS_PASSWORD
changed="$(docker compose exec -T -e DEMO_ACCOUNTS_PASSWORD -e OLD_DEMO_ACCOUNTS_PASSWORD \
  market-engine python - < infra/scripts/change_demo_passwords.py)"
printf '%s\n' "$changed" | grep -v '^FIRST_CLIENT_ID='
first_client_id="$(printf '%s\n' "$changed" | sed -n 's/^FIRST_CLIENT_ID=//p')"
docker compose exec -T postgres sh -c 'psql -X -q -v ON_ERROR_STOP=1 -v first_client_id="$1" -v old_hash="$2" -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  sh "$first_client_id" "$old_synthetic_hash" < infra/scripts/copy_synthetic_password_hash.sql
echo "Clients synthétiques avec l'ancien mot de passe : $(echo "SELECT count(*) FROM core.users WHERE is_demo AND status <> 'DELETED' AND password_hash = :'old_hash';" | docker compose exec -T postgres sh -c 'psql -X -q -t -A -v old_hash="$1" -U "$POSTGRES_USER" -d "$POSTGRES_DB"' sh "$old_synthetic_hash")"

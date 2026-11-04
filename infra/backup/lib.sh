#!/bin/sh
# Ce que partagent les scripts de sauvegarde (ADR-031). La connexion passe par les variables
# standard de PostgreSQL : PGHOST, PGUSER, PGPASSWORD, PGDATABASE.

SCHEMAS="core market ai risklab"
BACKUP_ROOT="${BACKUP_ROOT:-/backups}"
MLFLOW_ROOT="${MLFLOW_ROOT:-/mlflow}"
KEPT_BACKUPS=7

# Une ligne : le contenu qui compte le plus, comparé après chaque restauration. Comptes (dont le
# mot de passe haché) et journal d'audit, ligne par ligne, avec la dernière empreinte de la chaîne.
FINGERPRINT_SQL="
SELECT concat_ws('|',
  (SELECT count(*) FROM core.users),
  (SELECT md5(coalesce(string_agg(
     concat_ws(':', id, email_lookup, password_hash, status), ',' ORDER BY id), ''))
   FROM core.users),
  (SELECT count(*) FROM core.audit_logs),
  (SELECT md5(coalesce(string_agg(hash, ',' ORDER BY id), '')) FROM core.audit_logs),
  (SELECT hash FROM core.audit_logs ORDER BY id DESC LIMIT 1));"

log() {
  printf '%s\n' "$*"
}

# Vrai si la base contient déjà les tables de core-api : une base neuve n'a rien à sauvegarder
database_has_data() {
  [ "$(psql -XAtc "SELECT to_regclass('core.users') IS NOT NULL")" = "t" ]
}

# Les noms de sauvegardes, du plus ancien au plus récent : ils commencent par la date UTC
list_backups() {
  find "$BACKUP_ROOT" -mindepth 1 -maxdepth 1 -type d -name '2*' ! -name '*.partial' \
    -exec basename {} \; | sort
}

newest_backup() {
  list_backups | tail -n 1
}

# Une empreinte de toutes les migrations du dépôt : elle change dès qu'il y en a une nouvelle
migrations_fingerprint() {
  find /migrations -type f \( -name '*.sql' -o -name '*.py' \) | sort | xargs -r sha256sum |
    sha256sum | cut -d ' ' -f 1
}

# Valeur d'un champ texte du manifeste (écrit par backup.sh, une clé par ligne)
manifest_value() {
  sed -n "s/^  \"$2\": \"\(.*\)\",\{0,1\}\$/\1/p" "$BACKUP_ROOT/$1/manifest.json"
}

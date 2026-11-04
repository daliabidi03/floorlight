#!/bin/sh
# Une sauvegarde complète et cohérente (ADR-031) : backup.sh <raison>.
#
# Les quatre schémas sont lus dans un même instantané PostgreSQL : un ordre et son audit, écrits par
# deux services, ne peuvent pas être coupés entre deux fichiers. Le dossier n'apparaît sous son nom
# définitif qu'une fois complet et vérifié ; les plus anciennes ne partent qu'après ce succès.
set -eu
. /backup/lib.sh

reason="${1:-manual}"
MINIMUM_FREE_MB=2048
SNAPSHOT_WAIT_ATTEMPTS=100

if ! database_has_data; then
  log "Base vide : rien à sauvegarder."
  exit 0
fi

free_mb=$(df -Pm "$BACKUP_ROOT" | awk 'NR == 2 {print $4}')
if [ "$free_mb" -lt "$MINIMUM_FREE_MB" ]; then
  log "Sauvegarde refusée : ${free_mb} Mo libres, ${MINIMUM_FREE_MB} Mo nécessaires." >&2
  exit 1
fi

name="$(date -u +%Y%m%dT%H%M%SZ)-$reason"
work="$BACKUP_ROOT/$name.partial"
session="$(mktemp -d)"
mkdir -p "$work"

cleanup() {
  exec 3>&- 2>/dev/null || true
  rm -rf "$work" "$session"
}
trap cleanup EXIT

# Une session garde l'instantané ouvert pendant que pg_dump le lit
mkfifo "$session/commands"
psql -XAtq --set ON_ERROR_STOP=1 < "$session/commands" > "$session/snapshot" &
exec 3> "$session/commands"
echo "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY; SELECT pg_export_snapshot();" >&3
attempts=0
while [ ! -s "$session/snapshot" ]; do
  attempts=$((attempts + 1))
  if [ "$attempts" -gt "$SNAPSHOT_WAIT_ATTEMPTS" ]; then
    log "Instantané PostgreSQL indisponible." >&2
    exit 1
  fi
  sleep 0.1
done
snapshot="$(head -n 1 "$session/snapshot")"

for schema in $SCHEMAS; do
  log "Schéma $schema…"
  pg_dump --format=custom --compress=6 --snapshot="$snapshot" --schema="$schema" \
    --file="$work/$schema.dump"
done

fingerprint="$(psql -XAtq --set ON_ERROR_STOP=1 <<SQL
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET TRANSACTION SNAPSHOT '$snapshot';
$FINGERPRINT_SQL
COMMIT;
SQL
)"
echo "COMMIT;" >&3
exec 3>&-

log "MLflow…"
if [ -f "$MLFLOW_ROOT/mlflow.db" ]; then
  sqlite3 "$MLFLOW_ROOT/mlflow.db" ".backup '$session/mlflow.db'"
  gzip -6 -c "$session/mlflow.db" > "$work/mlflow.db.gz"
fi
if [ -d "$MLFLOW_ROOT/artifacts" ]; then
  tar -czf "$work/mlflow-artifacts.tar.gz" -C "$MLFLOW_ROOT" artifacts
fi

cat > "$work/manifest.json" <<JSON
{
  "name": "$name",
  "reason": "$reason",
  "createdAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "postgres": "$(psql -XAtc 'SHOW server_version')",
  "migrations": "$(migrations_fingerprint)",
  "fingerprint": "$fingerprint"
}
JSON
(cd "$work" && find . -type f -exec sha256sum {} + > "$session/checksums" && mv "$session/checksums" SHA256SUMS)

mv "$work" "$BACKUP_ROOT/$name"
log "Sauvegarde terminée : $name ($(du -sh "$BACKUP_ROOT/$name" | cut -f 1))"
/backup/prune.sh

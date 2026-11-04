#!/bin/sh
# Restaure une sauvegarde : restore.sh <nom> (ADR-031). Les applications doivent être arrêtées, ce
# que fait `task db:restore`.
#
# Les fichiers sont d'abord contrôlés et lus en entier, puis tous les schémas sont remplacés dans une
# seule transaction : au moindre échec, la base reste telle qu'elle était. Les comptes et le journal
# d'audit sont ensuite comparés à ceux de la sauvegarde.
set -eu
. /backup/lib.sh

name="${1:?nom de la sauvegarde attendu}"
folder="$BACKUP_ROOT/$name"
if [ ! -f "$folder/manifest.json" ]; then
  log "Sauvegarde introuvable : $name" >&2
  exit 1
fi

log "Contrôle des fichiers…"
(cd "$folder" && sha256sum -c -s SHA256SUMS)
# Lecture complète avant de toucher à la base : psql ne voit pas un échec de pg_restore dans le
# tuyau plus bas, il croirait à une fin normale et validerait la transaction.
for schema in $SCHEMAS; do
  pg_restore --file=/dev/null "$folder/$schema.dump"
done

log "Base de données…"
{
  for schema in $SCHEMAS; do
    echo "DROP SCHEMA IF EXISTS $schema CASCADE;"
    pg_restore --file=- "$folder/$schema.dump"
  done
} | psql -Xq --set ON_ERROR_STOP=1 --single-transaction --output=/dev/null --file=-

# Une base restaurée n'a aucune statistique : sans elles, le planificateur choisit de mauvais plans
# (risque d'un portefeuille à 529 ms au lieu de moins de 300, 04/11/2026)
log "Statistiques du planificateur…"
psql -Xq --set ON_ERROR_STOP=1 -c "ANALYZE"

log "MLflow…"
if [ -f "$folder/mlflow.db.gz" ]; then
  rm -f "$MLFLOW_ROOT/mlflow.db" "$MLFLOW_ROOT/mlflow.db-journal"
  gunzip -c "$folder/mlflow.db.gz" > "$MLFLOW_ROOT/mlflow.db"
fi
if [ -f "$folder/mlflow-artifacts.tar.gz" ]; then
  rm -rf "${MLFLOW_ROOT:?}/artifacts"
  tar -xzf "$folder/mlflow-artifacts.tar.gz" -C "$MLFLOW_ROOT"
fi

expected="$(manifest_value "$name" fingerprint)"
actual="$(psql -XAtq --set ON_ERROR_STOP=1 -c "$FINGERPRINT_SQL")"
if [ "$actual" != "$expected" ]; then
  log "Restauration incohérente : comptes ou journal d'audit différents." >&2
  log "Attendu : $expected" >&2
  log "Obtenu  : $actual" >&2
  exit 1
fi
log "Restauration terminée : $name, mêmes comptes et même chaîne d'audit."

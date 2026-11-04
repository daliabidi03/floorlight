#!/bin/sh
# Vide la base, pour prouver une restauration (task db:restore:test). Ne sert à rien d'autre : il
# refuse de tourner sans BACKUP_ALLOW_EMPTY=yes, que seule cette tâche pose, en développement.
set -eu
. /backup/lib.sh

if [ "${BACKUP_ALLOW_EMPTY:-no}" != "yes" ]; then
  log "Refusé : ce script efface la base." >&2
  exit 1
fi
for schema in $SCHEMAS; do
  psql -Xq --set ON_ERROR_STOP=1 -c "DROP SCHEMA IF EXISTS $schema CASCADE"
done
if database_has_data; then
  log "La base n'a pas été vidée." >&2
  exit 1
fi
log "Base vidée."

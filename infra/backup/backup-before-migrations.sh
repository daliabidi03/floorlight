#!/bin/sh
# Avant de démarrer des images qui migrent la base : une sauvegarde, s'il existe une migration que
# la dernière sauvegarde n'a pas connue. Les migrations s'appliquent au démarrage des services.
set -eu
. /backup/lib.sh

if ! database_has_data; then
  log "Base vide : aucune migration à protéger."
  exit 0
fi
newest="$(newest_backup)"
if [ -n "$newest" ] && [ "$(manifest_value "$newest" migrations)" = "$(migrations_fingerprint)" ]; then
  log "Aucune nouvelle migration depuis la sauvegarde $newest."
  exit 0
fi
/backup/backup.sh before-migrations

#!/bin/sh
# Service `backup` : une sauvegarde par jour, tant que la plateforme tourne (ADR-031). Le contrôle
# attend une heure après le démarrage : pendant `task up`, les services migrent encore la base. Un
# échec est écrit dans les journaux, sans arrêter le service : il réessaie à l'heure suivante.
set -u
. /backup/lib.sh

CHECK_INTERVAL_SECONDS="${BACKUP_CHECK_INTERVAL_SECONDS:-3600}"
MAXIMUM_AGE_SECONDS="${BACKUP_MAXIMUM_AGE_SECONDS:-86400}"

while true; do
  sleep "$CHECK_INTERVAL_SECONDS"
  newest="$(newest_backup)"
  age="$MAXIMUM_AGE_SECONDS"
  if [ -n "$newest" ]; then
    age=$(($(date +%s) - $(stat -c %Y "$BACKUP_ROOT/$newest")))
  fi
  if [ "$age" -ge "$MAXIMUM_AGE_SECONDS" ]; then
    /backup/backup.sh daily || log "Sauvegarde quotidienne en échec." >&2
  fi
done

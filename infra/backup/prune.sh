#!/bin/sh
# Ne garde que les sauvegardes les plus récentes. BACKUP_PROTECTED épargne celle qu'on s'apprête à
# restaurer : la sauvegarde de sécurité prise juste avant ne doit pas la chasser.
set -eu
. /backup/lib.sh

list_backups | sort -r | tail -n +$((KEPT_BACKUPS + 1)) | while read -r old; do
  if [ "$old" = "${BACKUP_PROTECTED:-}" ]; then
    continue
  fi
  log "Ancienne sauvegarde retirée : $old"
  rm -rf "${BACKUP_ROOT:?}/$old"
done

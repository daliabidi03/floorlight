#!/bin/sh
# Vérifie la conservation sans base de données : les 7 plus récentes restent, et celle qu'on va
# restaurer n'est jamais retirée (lancé par task db:restore:test).
set -eu

BACKUP_ROOT="$(mktemp -d)"
export BACKUP_ROOT
for day in 01 02 03 04 05 06 07 08 09; do
  mkdir "$BACKUP_ROOT/202611${day}T000000Z-test"
done
mkdir "$BACKUP_ROOT/20261110T000000Z-test.partial"

BACKUP_PROTECTED="20261102T000000Z-test" /backup/prune.sh > /dev/null

kept="$(find "$BACKUP_ROOT" -mindepth 1 -maxdepth 1 -type d -name '2*' ! -name '*.partial' | wc -l)"
if [ "$kept" -ne 8 ] || [ -d "$BACKUP_ROOT/20261101T000000Z-test" ] ||
  [ ! -d "$BACKUP_ROOT/20261102T000000Z-test" ] || [ ! -d "$BACKUP_ROOT/20261109T000000Z-test" ]; then
  echo "Conservation fausse : $kept sauvegardes gardées." >&2
  exit 1
fi
rm -rf "$BACKUP_ROOT"
echo "Conservation correcte : 7 sauvegardes, plus celle protégée."

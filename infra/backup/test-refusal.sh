#!/bin/sh
# Prouve que la restauration sait refuser (lancé par task db:restore:test, applications arrêtées).
# À partir de la dernière sauvegarde, trois copies abîmées : un fichier altéré, un fichier illisible
# aux sommes de contrôle pourtant justes, et un manifeste qui ne correspond pas au contenu.
set -eu
. /backup/lib.sh

source_name="$(newest_backup)"
source_folder="$BACKUP_ROOT/$source_name"
# Le nom ne commence pas par 2 : ce dossier n'est jamais pris pour une vraie sauvegarde
broken_name="test-refusal"
broken="$BACKUP_ROOT/$broken_name"

trap 'rm -rf "$broken"' EXIT

prepare_copy() {
  rm -rf "$broken"
  mkdir "$broken"
  for file in "$source_folder"/*; do
    ln -s "../$source_name/$(basename "$file")" "$broken/"
  done
}

seal_copy() {
  rm -f "$broken/SHA256SUMS"
  (cd "$broken" && find . ! -type d -exec sha256sum {} + > "$BACKUP_ROOT/.sums" &&
    mv "$BACKUP_ROOT/.sums" SHA256SUMS)
}

# Remplace un lien par une vraie copie, modifiable
own_file() {
  rm "$broken/$1"
  cp "$source_folder/$1" "$broken/$1"
}

expect_refusal() {
  label="$1"
  before="$(psql -XAtq --set ON_ERROR_STOP=1 -c "$FINGERPRINT_SQL")"
  if /backup/restore.sh "$broken_name" > /dev/null 2>&1; then
    log "$label : la restauration aurait dû être refusée." >&2
    exit 1
  fi
  after="$(psql -XAtq --set ON_ERROR_STOP=1 -c "$FINGERPRINT_SQL")"
  if [ "$before" != "$after" ]; then
    log "$label : refusée, mais la base a changé." >&2
    exit 1
  fi
  log "Refus correct, base inchangée : $label."
}

prepare_copy
own_file risklab.dump
printf 'altere' >> "$broken/risklab.dump"
expect_refusal "fichier altéré"

prepare_copy
own_file risklab.dump
printf 'ce fichier ne contient pas de sauvegarde' > "$broken/risklab.dump"
seal_copy
expect_refusal "fichier illisible, sommes de contrôle justes"

prepare_copy
own_file manifest.json
sed -i 's/"fingerprint": "[^|]*|/"fingerprint": "0|/' "$broken/manifest.json"
seal_copy
if /backup/restore.sh "$broken_name" > /dev/null 2>&1; then
  log "Manifeste faux : la comparaison n'a rien vu." >&2
  exit 1
fi
log "Refus correct : comptes différents de ceux annoncés par le manifeste."

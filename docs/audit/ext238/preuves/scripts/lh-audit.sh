#!/bin/zsh
# Lighthouse (4 catégories, médiane de 3) d'une liste de pages : lh-audit.sh <dossier> <compte> <chemin>...
folder=$1; account=$2; shift 2
mkdir -p $folder
cd "/Users/medaliabidi/Documents/faculte projet/simulateur-salle-marche"
export DEMO_ACCOUNTS_PASSWORD="$(grep '^DEMO_ACCOUNTS_PASSWORD=' .env | cut -d= -f2-)"
for page in "$@"; do
  # Machine calme : charge sur 1 minute sous 6, 5 minutes au plus
  for w in $(seq 1 30); do l=$(sysctl -n vm.loadavg | awk '{print int($2)}'); [ "$l" -lt 6 ] && break; sleep 10; done
  LIGHTHOUSE_FOLDER=$folder LIGHTHOUSE_ACCOUNT=$account node /private/tmp/claude-501/-Users-medaliabidi-Documents-faculte-projet-simulateur-salle-marche/cc99f91b-7c63-4df5-9e4d-7e1bbf6c3469/scratchpad/audit/lighthouse-audit.mjs $page > $folder/log-${page//[\/?=]/_}.txt 2>&1
  echo "$page exit=$? charge=$(sysctl -n vm.loadavg | awk '{print $2}')" >> $folder/summary.txt
done
echo done >> $folder/summary.txt

#!/bin/zsh
# 20 passages de chaque fichier, seul, puis la suite complète deux fois : statut et durée de chaque passage
out=$1
# Machine calme : attendre une charge sur 1 minute sous 6, 15 minutes au plus
for w in $(seq 1 90); do l=$(sysctl -n vm.loadavg | awk '{print int($2)}'); [ "$l" -lt 6 ] && break; sleep 10; done
echo "départ $(date +%H:%M:%S) charge=$(sysctl -n vm.loadavg)" >> "$out/summary.txt"
cd "/Users/medaliabidi/Documents/faculte projet/simulateur-salle-marche/apps/web"
for file in src/app/layout/GlobalSearch.test.tsx src/features/auth/components/LoginPage.test.tsx; do
  for i in $(seq 1 20); do
    started=$(date +%s)
    npx vitest run "$file" > "$out/last.log" 2>&1
    code=$?
    load=$(sysctl -n vm.loadavg | awk '{print $2}')
    echo "$file passage=$i code=$code durée=$(( $(date +%s) - started ))s charge=$load $(grep -E 'Tests ' "$out/last.log" | tr -s ' ')" >> "$out/summary.txt"
  done
done
for i in 1 2; do
  started=$(date +%s)
  npx vitest run > "$out/full-$i.log" 2>&1
  echo "suite complète passage=$i code=$? durée=$(( $(date +%s) - started ))s charge=$(sysctl -n vm.loadavg | awk '{print $2}') $(grep -E 'Tests ' "$out/full-$i.log" | tr -s ' ')" >> "$out/summary.txt"
done
echo done >> "$out/summary.txt"

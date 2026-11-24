#!/bin/zsh
# Série réelle de l'audit EXT-238 : mesure des requêtes (chauffe), série complète sans argument,
# remise en état des captures de rôles, puis audit du site. Une seule opération lourde à la fois.
out=$1
SP=/private/tmp/claude-501/-Users-medaliabidi-Documents-faculte-projet-simulateur-salle-marche/cc99f91b-7c63-4df5-9e4d-7e1bbf6c3469/scratchpad
cd "/Users/medaliabidi/Documents/faculte projet/simulateur-salle-marche"
step() { local name=$1; shift; echo "$name start $(date +%H:%M:%S) charge=$(sysctl -n vm.loadavg | awk '{print $2}') swap=$(sysctl -n vm.swapusage | awk '{print $6}')" >> $out/summary.txt; "$@" > $out/$name.log 2>&1; echo "$name=$? end $(date +%H:%M:%S)" >> $out/summary.txt; }
# Charge sur 1 minute sous 10, 15 minutes au plus (règle du 11/11/2026)
for w in $(seq 1 90); do l=$(sysctl -n vm.loadavg | awk '{print int($2)}'); [ "$l" -lt 10 ] && break; sleep 10; done
step req-trader task requests:measure -- $out/req-trader.jsonl trader
step req-analyste task requests:measure -- $out/req-analyste.jsonl analyste
step req-formateur task requests:measure -- $out/req-formateur.jsonl formateur
step req-admin task requests:measure -- $out/req-admin.jsonl admin
step series task test:e2e:stack
git checkout -- docs/rapport/captures/roles
git status --short > $out/git-status-after-series.txt
docker compose exec -T postgres psql -U postgres -d floorlight -AF'|' < $SP/audit/mode-exec2.sql > $out/mode-exec-after-series.txt 2>&1
docker compose exec -T postgres psql -U postgres -d floorlight -Atc "select count(*) from core.executions" >> $out/mode-exec-after-series.txt
docker compose exec -T postgres psql -U postgres -d floorlight -Atc "select count(*) from core.audit_logs where action='SIMULATION_SETTINGS_CHANGED'" >> $out/mode-exec-after-series.txt
step audit-site task audit:site
git checkout -- docs/rapport/captures/roles 2>/dev/null
echo done >> $out/summary.txt

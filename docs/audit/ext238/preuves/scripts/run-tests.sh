#!/bin/zsh
# Chaîne des tests existants de l'audit EXT-238 : chaque étape écrit son code de sortie et ses heures
out=$1
cd "/Users/medaliabidi/Documents/faculte projet/simulateur-salle-marche"
step() { local name=$1; shift; echo "$name start $(date +%H:%M:%S)" >> $out/summary.txt; "$@" > $out/$name.log 2>&1; echo "$name=$? end $(date +%H:%M:%S)" >> $out/summary.txt; }
step lint task lint
step typecheck task typecheck
step testci task test:ci
step testweb task test:web
step testpython task test:python
step testjava task test:java
step e2e task test:e2e
echo done >> $out/summary.txt

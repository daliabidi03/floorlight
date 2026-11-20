# Demande du 19/11/2026 — banques cotées manquantes et validation face à l'EBA

Enregistrée mot pour mot.

> Pour aujourd'hui, en journée (sans construction ni série réelle), sur la branche de la PR #69 :
> 1. Ajoute les banques tunisiennes cotées qui manquent (Attijari, Amen Bank, BH Bank, Wifack et les autres cotées), avec leurs états financiers officiels (CMF, BVMT ou site de la banque) : chaque chiffre avec lien, page et origine « Lu / Calculé / Estimé ».
> 2. Comparaison avec l'EBA : le niveau moyen est proche, mais le classement des banques ne l'est pas (Spearman 0,04). Améliore la différenciation entre banques avec leurs expositions publiées (souveraines, taux, marché, crédit par secteur), SANS tricher : calibre sur une partie des données et valide sur l'autre (ou validation croisée), et publie le résultat honnêtement, avant/après, dans docs/evaluations et sur l'écran.
> 3. Tests, docs, ADR, journal ; tout commité et poussé, dépôt propre et port 5174 libre avant 1 h.
>
> Puis programme un minuteur en arrière-plan jusqu'à 1 h 00 cette nuit, et applique docs plan-ext161 (le plan de la nuit du 19 au 20) : étiquettes de retour, construction par familles (images de base tirées d'abord si le DNS de BuildKit échoue), mise en ligne conteneur par conteneur, série réelle complète, Lighthouse des écrans du stress testing, captures « après », rapport final rapport-ext161-180.md, fusion de la PR #69 seulement si tout est vert. Retour aux étiquettes si rouge à 7 h. Mêmes règles que d'habitude, sans t'arrêter.

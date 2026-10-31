# Captures de la Phase 5 — Stratégies et backtesting

Preuves visuelles, prises le 31/10/2026 (vers 05:58 UTC) sur la plateforme démarrée (`task up`, `task seed`), en HTTPS (https://localhost:5443), 1 440 px de large, avec un client neuf inscrit par le parcours. Mode des données : Réel différé ; historique de Coca-Cola (KO) : Yahoo Finance, téléchargé sur le poste (`task data:download`), jamais versionné.

La console du navigateur est restée vide pendant ces captures (aucune erreur, aucun avertissement).

| Fichier | Ce qu'elle montre | Exigences |
|---|---|---|
| `strategies-formulaire.png` | écran Stratégies : instrument (KO, historique réel depuis le 03/01/2007), période de 5 ans, capital, quatre stratégies de la bibliothèque proposées d'emblée, paramètres en curseurs | ANA-03, ANA-04 |
| `constructeur.png` | constructeur sans code : conditions d'entrée et de sortie (le cours croise sa moyenne sur 50 séances), stop-loss 8 %, la stratégie relue en français par le serveur | ANA-04 |
| `strategies-progression.png` | le calcul part dans la file (`202 Accepted`) : carte « Backtest · En attente », barre de progression, bouton « Annuler le calcul » | NFR-01 |
| `strategies-resultat.png` | résultat : sources et licence, garde contre le biais d'anticipation, courbes de 5 stratégies superposées, « À retenir », mesures côte à côte (meilleure valeur en gras), règles de chaque stratégie, bouton « Rapport PDF » | ANA-03, ANA-05, UI-09 |
| `mes-analyses-vide.png` | « Mes analyses » d'un nouveau compte : état vide qui mène à l'écran Stratégies ; les phases suivantes annoncées | UI-09 |
| `mes-analyses-comparaison.png` | deux backtests comparés (A : 5 ans, B : 2 ans) : courbes en base 100, « Périodes différentes » signalé, mesures côte à côte, exports CSV | UI-09, ANA-05 |
| `mes-analyses-comparaison-sombre.png` | le même écran en thème sombre | UI-09 |
| `rapport-pdf-page-1.png` | rapport PDF téléchargé par le parcours réel, page 1 : avertissement, ce qui a été testé, source avec licence et date, méthode, courbes (couleurs et tirets de l'écran) | UI-09 |
| `rapport-pdf-page-2.png` | page 2 : mesures côte à côte (meilleure valeur en gras), règles de chaque stratégie en français | UI-09, ANA-04, ANA-05 |

Reproduire : `task up`, puis `task test:e2e:stack -- e2e/strategies.spec.ts` (le parcours « Mes analyses » enregistre `mes-analyses.png` et `rapport-backtest.pdf` dans `apps/web/test-results/`).

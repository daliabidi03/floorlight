# ADR-025 — Scénarios de marché jouables (Phase 6, tranche 6e)

- **Statut :** accepté le 03/11/2026.
- **Exigences concernées :**
  - FOR-05 (au moins 5 scénarios jouables : krach, hausse brutale des taux, bulle, flash crash, crise de liquidité, avec objectif, durée et débriefing) ;
  - ADM-10 (gérer les scénarios de marché : liste, recherche, création, modification, archivage, actions auditées) ;
  - règle d'or 6 (données simulées étiquetées), CLAUDE.md §10 (référence d'abord).
- **Liens :**
  - [ADR-002 D7](ADR-002-architecture.md) : modèle d'exécution unique ;
  - [ADR-021 D2](ADR-021-strategies-et-backtesting.md) : décision à la clôture, exécution à l'ouverture suivante ;
  - [ADR-005 §4](ADR-005-securite-identite-audit.md) : permissions `academy:learn`, `market_scenario:manage` ;
  - formules F-SCN-01 à F-SCN-03 dans [formules.md](../formules.md).

## Contexte

Un scénario place l'élève dans une situation de marché (un krach, une bulle…) avec un objectif à tenir sur une durée, puis lui explique ce qui s'est passé. Le marché commun de la plateforme (fil des prix, ADR-007) ne peut pas servir : un krach déclenché pour un élève le serait pour tous.

## D1 — Une partie par élève, isolée du marché commun

- Options :
  - (a) appliquer le scénario au fil des prix commun, le temps d'une séance de cours ;
  - (b) une partie privée par élève, avec son propre portefeuille et ses propres cours ;
  - (c) un simple récit, sans ordre.
- **Choix : (b).** (a) imposerait le krach à tous les utilisateurs ; (c) ne serait pas « jouable ». La partie vit dans market-engine (table `scenario_runs`) : il génère les cours, exécute les ordres par le modèle d'exécution unique et rédige le débriefing.
- **Argent de la partie, à part** : un capital de départ propre au scénario, déjà investi selon une répartition (par exemple 60 % actions, 30 % obligations, 10 % or) ; aucun lien avec les portefeuilles virtuels de core-api.

## D2 — Des actifs génériques, aux cours fictifs, étiquetés comme tels

- Options : (a) des instruments réels du catalogue ; (b) des actifs génériques par classe (« Panier d'actions », « Obligation d'État à 10 ans », « Or », « Euro contre dollar »).
- **Choix : (b).** Un krach fictif sur « Coca-Cola » ferait croire à un cours réel. Chaque actif part de 100 (base 100) ; l'écran porte le badge « Simulé » et dit « cours fictifs du scénario ». Chaque scénario cite l'épisode réel dont il s'inspire (krach d'octobre 1987, hausse des taux de 2022…), sans prétendre en reproduire les chiffres.
- Montants en dollars (USD), devise du scénario, renvoyée par l'API.
- Coûts d'exécution : les paramètres de la classe d'actif de chaque actif, ceux du trading manuel (ADR-012), avec sa volatilité et son volume par défaut.

## D3 — Un scénario = des phases ; les cours sont générés au départ, révélés séance par séance

- **Phase** : un nombre de séances, un titre, une nouvelle affichée quand elle commence (« Les marchés ouvrent en forte baisse… »), et pour chaque actif le mouvement total de la phase et sa volatilité ; et pour la liquidité, un multiplicateur de la fourchette et de l'impact, un diviseur du volume (crise de liquidité).
- **Cours** (F-SCN-01) : rendement de chaque séance = rendement moyen de la phase + bruit gaussien à la volatilité de la phase, tiré d'une graine propre à la partie (rejouable à l'identique ; une autre partie, une autre graine). L'ouverture d'une séance est la clôture de la veille.
- **Tout est généré au départ et gardé dans la partie** ; l'API ne renvoie que les séances déjà jouées et les nouvelles des phases déjà commencées : l'élève ne peut pas lire l'avenir (même garde que le backtest, ADR-021 D2).
- **Le scénario est copié dans la partie** au départ : une modification par l'administrateur ne change pas une partie en cours.

## D4 — Jouer : ordres à la clôture, exécution à l'ouverture suivante, en avançant le temps

- L'élève voit la séance t (cours de clôture, valeur, nouvelle), passe des ordres au marché (acheter, vendre une quantité), puis avance d'une séance ou de cinq. Les ordres s'exécutent à l'ouverture de t + 1 par le modèle d'exécution unique, aux coûts de la phase (F-SCN-02). Vente à découvert interdite ; un achat ne dépasse pas les liquidités.
- **Référence** (CLAUDE.md §10) : l'investisseur passif, qui garde la répartition de départ sans rien faire.

## D5 — Objectif, durée, débriefing

- **Objectif**, un de trois (F-SCN-03) : finir avec un rendement d'au moins X % ; ne jamais perdre plus de X % depuis le plus haut (drawdown) ; faire mieux que l'investisseur passif.
- **Durée** : la somme des séances des phases (de 10 à 60).
- **Débriefing** à la dernière séance : objectif tenu ou non, avec ses chiffres ; la courbe de valeur contre l'investisseur passif ; les phases, enfin révélées, avec le mouvement de chaque actif ; les ordres passés ; « Ce qu'il fallait retenir » (texte du scénario) ; l'épisode réel dont il s'inspire.

## D6 — Cinq scénarios livrés, gérés ensuite par l'administrateur (ADM-10)

- Krach, hausse brutale des taux, bulle, flash crash, crise de liquidité : écrits dans une migration, chacun avec ses phases, son objectif et son débriefing en français simple.
- **Gestion** (permission `market_scenario:manage`, formateur et administrateur) : liste avec recherche, création, modification, archivage (un scénario archivé ne se lance plus, ses parties restent lisibles) ; bornes vérifiées par le domaine (422 expliqué) ; chaque action inscrite au journal d'audit par la boîte d'envoi de market-engine (ADR-007 D12).

## Écartés

- **Scénario sur le fil des prix commun** : voir D1.
- **Avancer le temps automatiquement (horloge)** : l'élève doit pouvoir réfléchir ; il avance quand il est prêt.
- **Ordres limités dans les scénarios** : le but est de réagir à la situation ; les ordres au marché suffisent, et les ordres à cours limité s'apprennent dans le simulateur.
- **Garder la partie dans core-api** : il faudrait y recopier le modèle d'exécution (ADR-002 D7) et la génération des cours.

## Conséquences

- Tables `market.market_scenarios` et `market.scenario_runs` ; domaine pur `app/domain/scenarios/`.
- Écrans : Académie › Scénarios (liste, partie, débriefing) ; Administration › Scénarios de marché.
- La progression de l'élève (FOR-07) pourra compter les scénarios réussis : core-api lirait les parties terminées par une API interne ; pas dans cette tranche.

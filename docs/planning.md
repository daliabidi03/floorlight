# Planning prévisionnel — Floorlight

> Projet individuel (un seul développeur, assisté par Claude Code). Établi le 26/10/2026, **sans date de soutenance connue** : à recaler dès qu'elle sera fixée.
>
> **Hypothèse de travail (confirmée le 29/10/2026, date toujours inconnue)** : soutenance vers le **11/06/2027**, fin du calendrier ci-dessous. Toutes les dates à venir en découlent ; si la date réelle est plus tôt, appliquer le §4.
> Revu à chaque fin de phase (rituel de fin de phase, `PROMPTS.md`).

---

## 1. Hypothèses

- Environ **20 heures par semaine** sur le projet, en parallèle des cours.
- Les durées comprennent : construction, tests, vérification manuelle, mise à jour de la documentation, et le temps de **comprendre ce qui a été fait** pour pouvoir le défendre.
- Deux semaines tampons sont réservées aux examens et aux congés de fin d'année ; leurs dates sont **à caler sur le calendrier ESPRIT**.
- Les phases les plus lourdes sont l'IA des marchés (P7) et le stress testing (P8) : modèles à entraîner, comparer et expliquer.

## 2. Calendrier

| Phase | Contenu | Durée | Semaines | Dates |
|---|---|---|---|---|
| P0 | Comprendre, décider, planifier | — | — | ✅ 26/10/2026 |
| P1 | Socle technique et design system | 2 sem. | S1–S2 | 26/10 → 06/11/2026 |
| P2 | Identité, sécurité, rôles, audit | 2 sem. | S3–S4 | 09/11 → 20/11/2026 |
| P2B | Mise en ligne : Supabase, préprod et prod, SEO (ajoutée le 27/10/2026) · **en attente**, coût 0 € imposé (ADR-006 §0) | 1 sem. | hors enchaînement | lancée à la demande, au plus tard avant P12 (probablement avant la soutenance) |
| P3 | Marchés et données | 2 sem. | S5–S6 | 23/11 → 04/12/2026 |
| P4 | Trading, portefeuille et risque | 3 sem. | S7–S9 | 07/12 → 25/12/2026 |
| — | **Tampon** : fin d'année, rattrapage | 2 sem. | S10–S11 | 28/12/2026 → 08/01/2027 |
| P5 | Stratégies et backtesting | 2 sem. | S12–S13 | 11/01 → 22/01/2027 |
| — | **Tampon** : examens du semestre 1 | 2 sem. | S14–S15 | 25/01 → 05/02/2027 |
| P6 | Académie et Arène (contenus pédagogiques) | 3 sem. | S16–S18 | 08/02 → 26/02/2027 |
| P7 | IA des marchés et XAI | 4 sem. | S19–S22 | 01/03 → 26/03/2027 |
| P8 | Stress testing bancaire et XAI | 4 sem. | S23–S26 | 29/03 → 23/04/2027 |
| P9 | Actuariat | 2 sem. | S27–S28 | 26/04 → 07/05/2027 |
| P10 | Administration et supervision | 1 sem. | S29 | 10/05 → 14/05/2027 |
| P11 | Fonctionnalités originales | 2 sem. | S30–S31 | 17/05 → 28/05/2027 |
| P12 | Qualité finale et soutenance | 2 sem. | S32–S33 | 31/05 → 11/06/2027 |

**État au 07/11/2026 :** les phases P1 à P12 sont terminées, très en avance sur ce calendrier. La phase P2B reste en attente, à la demande (NFR-11 à NFR-13).

## 3. Jalons

| Jalon | Date visée | Ce qu'on peut montrer |
|---|---|---|
| J1 — Socle | 06/11/2026 | `task up` démarre tout ; page `/design` en sombre, clair et daltonien ; CI verte |
| J2 — MVP trading | 25/12/2026 | inscription → cotations en direct → ordre avec feu de risque → portefeuille |
| J3 — Laboratoire et formation | 26/02/2027 | backtests comparés, académie avec quiz, concours |
| J4 — IA et stress testing | 23/04/2027 | prédictions expliquées, agent RL, stress test conventionnel vs islamique |
| J5 — Couverture complète | 14/05/2027 | toutes les exigences des sections 0 à 11 de `docs/01` ✅ |
| J6 — Prêt pour la soutenance | 11/06/2027 | démo de 15 minutes, documentation finale, matrice à 100 % |

## 4. Si la soutenance est plus tôt

1. Réduire d'abord les **tampons**.
2. Puis la **Phase 11** (fonctionnalités originales `EXT-*`), qui n'est faite qu'après la couverture complète du cahier des charges (EXT-07 et EXT-08 sont déjà intégrées en Phases 1–2).
3. Ne jamais réduire la **Phase 12** (qualité, tests de bout en bout, préparation de la soutenance).

## 5. Suivi

| Phase | Début réel | Fin réelle | Écart | Commentaire |
|---|---|---|---|---|
| P0 | 26/10/2026 | 26/10/2026 | 0 | validée le 26/10/2026 |
| P1 | 26/10/2026 | 26/10/2026 | 11 jours d'avance sur la fin prévue (06/11) | socle complet ; les phases suivantes gardent leurs dates prévues tant que la soutenance n'est pas fixée |
| P2 | 27/10/2026 | 27/10/2026 | 24 jours d'avance sur la fin prévue (20/11) | identité, sécurité, rôles, audit ; SEC-04 et les événements WebSocket de SEC-06 se terminent en P4 et P3 ; une **Phase 2B — Mise en ligne** est ajoutée à la demande de l'utilisateur (étape 3) |
| P2B | — | — | — | **en attente** depuis le 27/10/2026 : reportée par l'utilisateur, coût 0 € imposé (ADR-006 §0) ; on enchaîne sur P3 |
| P3 | 27/10/2026 | 28/10/2026 | 37 jours d'avance sur la fin prévue (04/12) | marchés et données en 7 tranches verticales (ADR-007) : 3 modes du moteur, graphiques et indicateurs, fondamentaux, actualités, macroéconomie, administration des données et des paramètres ; ANA-03 (backtesting), NFR-01 et TRD-01 se terminent en P4–P5 |
| P4 | 28/10/2026 | 29/10/2026 | 57 jours d'avance sur la fin prévue (25/12) | trading, portefeuille et risque en tranches verticales C1 à C7 (ADR-012 D1 à D20) ; jalon J2 « MVP trading » atteint ; NFR-01 se termine en P5 (calculs longs en jobs asynchrones) |
| Feuille de route vers P5 | 29/10/2026 | 31/10/2026 | — | étapes 1 à 3 (validation de P4, identité visuelle, données officielles), puis B (page d'accueil signature, ADR-015) et C (tableau de bord, homogénéité) terminées le 29/10/2026 ; design validé et quatre corrections le 30/10/2026 ; **D (catalogue de 1 082 instruments, ADR-016) terminée le 30/10/2026** ; E1 (clients de démonstration, ADR-017) et E2 (base de données, ADR-018) terminées le 30/10/2026 ; E3 (console d'administration : ADM-09, ADM-11 sans les concours, ADM-12 ; ADR-019) terminée le 31/10/2026 ; **étape 4 (jeux de données de l'IA et du Risk Lab, ADR-020) terminée le 31/10/2026** ; étape 5 (EXT-10, EXT-12, EXT-13 au cahier des charges) terminée le 31/10/2026 ; feuille de route terminée |
| P5 | 31/10/2026 | 31/10/2026 | 83 jours d'avance sur la fin prévue (22/01/2027) | stratégies et backtesting en 3 tranches verticales (ADR-021 D1 à D10) : 5a moteur sans biais d'anticipation, bibliothèque, comparaison, calculs longs `libs/jobs` et écran Stratégies ; 5b constructeur sans code ; 5c « Mes analyses », comparaison et exports CSV et PDF ; jalon J3 « Laboratoire et formation » atteint pour sa partie laboratoire (la formation vient en P6) ; UI-09 se termine en P7–P9 (prédictions, agent, stress tests, actuariat) |
| Refonte 2, rapport, B2, B3 | 31/10/2026 | 02/11/2026 | — | refonte visuelle 2 (ADR-022 D1 à D12), rapport technique, présentation et vidéo de démonstration, pages publiques finales (B2, D13), filtres en fenêtre et formulaire de backtest compact (B3, D14) ; vérifiés de nouveau le 03/11/2026 (captures `docs/captures/design/refonte-2/b2-b3/`) |
| P6 | 02/11/2026 | 03/11/2026 | 115 jours d'avance sur la fin prévue (26/02/2027) | Académie et Arène en 7 tranches verticales (ADR-023 à ADR-027) : parcours, leçons, glossaire relié ; quiz, évaluations, progression ; exercices corrigés dans le simulateur ; stratégies avancées (options, couverture, paires) ; 5 scénarios de marché jouables et leur gestion ; Arène (concours, défis, badges, statistiques) ; contenus gérés par le formateur et suivi des apprenants ; **jalon J3 « Laboratoire et formation » atteint** |
| P7 | 03/11/2026 | 06/11/2026 | 140 jours d'avance sur la fin prévue (26/03/2027) | IA des marchés et XAI en 7 tranches (ADR-028) ; entre-temps, décisions de l'utilisateur du 05/11/2026 : accueil, valeurs de marché (ADR-034), administration du catalogue (ADR-035), tableau de bord en verre, palette |
| P8 | 06/11/2026 | 06/11/2026 | 168 jours d'avance sur la fin prévue (23/04/2027) | stress testing bancaire et XAI en 7 tranches (ADR-037) : panel BCT et FDIC, chaîne propre à chaque type de banque, scénarios générés, trois familles de modèles jugées sur la crise de 2008, résultats, Shapley exact, administration |
| P9 | 06/11/2026 | 06/11/2026 | 182 jours d'avance sur la fin prévue (07/05/2027) | actuariat en 6 tranches (ADR-038) : produits, tarification expliquée, marges, sinistralité, provisionnement, ruine |
| P10 | 06/11/2026 | 06/11/2026 | 189 jours d'avance sur la fin prévue (14/05/2027) | presque tout existait déjà : résultats des simulations (ADR-039), revue de l'audit, un manque corrigé |

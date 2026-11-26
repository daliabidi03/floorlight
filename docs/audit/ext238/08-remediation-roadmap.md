# 08 — Feuille de route de correction

Audit EXT-238 · 24/11/2026. Rien n'a été corrigé pendant l'audit. Chaque lot ci-dessous demande une **autorisation distincte** (mission § 12), surtout ceux qui touchent des données en base (marqués ⚠ données).

Complexité : **S** (moins d'une demi-journée), **M** (une à deux journées), **L** (plus de deux journées). Les lots sont ordonnés par risque, puis par dépendance.

## Lot 0 — Avant toute démonstration (sécurité et honnêteté des chiffres)

| Ordre | Anomalies | Travail | Complexité | Dépend de | Critères d'acceptation |
|---|---|---|---|---|---|
| 0.1 | AUD-02 | Générer des secrets propres au poste, changer le mot de passe des comptes de démonstration, lier `web` à `127.0.0.1` par défaut (variable pour la démonstration en réseau) | S | — | Comparaison `.env` / `.env.example` : 0 valeur identique ; `docker ps` : `127.0.0.1:5443` ; connexion depuis une autre machine refusée sauf mode démonstration voulu |
| 0.2 | AUD-01, AUD-04 | Exposer la source, le mode, le prix de référence et les coûts de chaque exécution (API, contrat, client généré, écran Historique) ; « source non enregistrée » avant le 18/11 | M | — | `GET /api/v1/executions` rend `priceSource` ; l'écran Historique l'affiche ; test d'intégration sur une exécution en Simulé |
| 0.3 | AUD-01 | Décider (ADR) du sort des ordres en attente d'un portefeuille réel pendant un rejeu ou une simulation : suspendus, ou exécutés et marqués ; le portefeuille montre « mixte » s'il contient des exécutions non réelles | M | 0.2 | Parcours réel : un ordre à cours limité posé en Réel différé ne s'exécute pas (ou s'exécute marqué) pendant un rejeu ; `GET /portfolios/{id}` dit « mixte » |
| 0.4 | AUD-01 | Isoler les parcours qui changent le mode global (`simulation-settings.spec.ts`) : comptes de test sans ordre en attente, ou série dédiée qui vérifie avant/après qu'aucune exécution d'un compte non test n'a eu lieu hors mode réel | S | — | Requête de contrôle (09 § 8) : 0 nouvelle exécution hors mode réel pour un compte non test après une série |
| 0.5 | AUD-01 ⚠ données | Recréer les six portefeuilles d'exemple (ou annuler leurs exécutions du 08/11 19:41) | S | 0.3, autorisation | Portefeuille d'exemple du trader sans vente AAPL à 221,49 ni achat JPM à 208,75 |
| 0.6 | AUD-25 | Dire, dans le panneau de Dali et sur `/dali`, que la question part chez un fournisseur de modèle externe (nommé), et conseiller de ne pas y écrire de données personnelles | S | — | Phrase visible avant la première question ; lien vers Sources |

## Lot 1 — Données de marché justes

| Ordre | Anomalies | Travail | Complexité | Dépend de | Critères d'acceptation |
|---|---|---|---|---|---|
| 1.1 | AUD-03 | Ignorer les lectures sans volume (Spark) dans l'écart du volume cumulé ; test unitaire qui alterne Spark et Chart | S | — | Test : séquence Chart(1 000) → Spark(0) → Chart(1 500) → volume de la bougie 1 500 (et non 2 500) |
| 1.2 | AUD-03 ⚠ données | Reconstruire les bougies réelles depuis le 03/11 (volumes) ; masquer le volume relatif tant que ce n'est pas fait | M | 1.1, autorisation | Médiane du volume réel de KO du même ordre que l'historique Yahoo (±50 %) ; volumes relatifs de Marchés autour de 1 |
| 1.3 | AUD-05 | Dater le prix calculé sur la courbe à la séance de la courbe ; aucune bougie d'obligation le week-end | S | — | Test : aucune bougie UST-* un samedi ou un dimanche ; fenêtre de risque du portefeuille d'exemple jusqu'à la dernière séance |
| 1.4 | AUD-16 | Décimaux en notation fixe dans toutes les réponses | S | — | Aucune valeur « E » dans les bougies de 400 séances de 8 instruments |
| 1.5 | AUD-28 | Exclure les comptes de parcours automatiques de « Clients réels » (population « Tests ») | S | — | `population=REAL` : clients actifs = comptes non démo et non test |
| 1.6 | AUD-29 | Réimportation planifiée des séries BCE, BRI, OCDE | S | — | Tableau de bord administrateur : « Sources à revoir : 0 » |
| 1.7 | AUD-23, AUD-24 | Rendement du jour de l'indice vide avant sa clôture ; libellé « temps réel chez le fournisseur » avec l'heure du cours | S | — | Écran Portefeuille le matin : « pas encore de cours » ; fiche AAPL : plus de « temps réel » seul |

## Lot 2 — Qualité et chaîne de vérification

| Ordre | Anomalies | Travail | Complexité | Dépend de | Critères d'acceptation |
|---|---|---|---|---|---|
| 2.1 | AUD-06 | Corriger l'assertion mypy de `test_boe_results.py` | S | — | `task typecheck` vert |
| 2.2 | AUD-07 | Vérification locale ADR-032 = `task check` complet hors build de jour, sortie notée ; rejouer la CI sur `main` et les PR #75 à #94 dès le retour des minutes | S | 2.1 | Journal : `task check` vert pour chaque fusion ; CI verte sur `main` |
| 2.3 | AUD-08, AUD-09 | Marge de Dali : corriger le classement F-ARN-01 / guide § 4.2 ; compléter competition-score, commercial-premium, sharpe-ratio | M | — | Évaluation principale ≥ 99 % (100/101), inédit-2 ≥ 86,7 % (26/30), sans seuil baissé |
| 2.4 | AUD-09 | Compléter les fiches du glossaire de l'Intelligence Lab et du risque (≈ 60 termes, dont shap-value, lime, expected-shortfall, historical-var, sortino-ratio) | M | 2.3 | 0 fiche incomplète parmi les termes affichés par ces pages ; évaluation de Dali toujours verte |
| 2.5 | AUD-14 | 403 avant la validation (règles d'URL par préfixe) ; test de matrice qui exige 403 sur les écritures | S | — | Sonde des écritures interdites : 0 × 400 |
| 2.6 | AUD-20 | 404 sur l'export d'un portefeuille qui n'est pas le sien | S | — | IDOR : 404 |
| 2.7 | AUD-26, AUD-37 | `audit:site` : charger `.env`, ne contrôler que le thème réel, découper ; `linkFromMailpit` : attendre l'e-mail par son objet | S | — | `task audit:site` vert en moins de 30 min ; `identity.spec.ts:94` vert trois fois de suite |
| 2.8 | AUD-35 | Identifier les signalements CSP (onglet Issues) | S | — | Bonnes pratiques Lighthouse 100 |
| 2.9 | AUD-19, AUD-22 | Fiche F-STR-02 ; constante partagée ; découpage des fichiers de plus de 450 lignes au prochain passage | S | — | `git grep TRADING_DAYS_PER_YEAR apps/web/src` : une définition |

## Lot 3 — Performance

| Ordre | Anomalies | Travail | Complexité | Dépend de | Critères d'acceptation |
|---|---|---|---|---|---|
| 3.1 | AUD-11 | Logos servis par Nginx (fichiers statiques ou planche) | S | — | Premier chargement de Marchés : 1 requête sans jeton ; test de charge 30 sessions sur une adresse IP : 0 × 429 |
| 3.2 | AUD-13, AUD-12 | Différer Arène, Académie et Salle des jeux du tableau de bord ; graphiques secondaires de Marchés ; panneaux d'entraînement de l'Agent IA | M | — | Tableau de bord ≤ 10 requêtes au premier écran ; Lighthouse ≥ 95 sur les quatre pages (médiane de 3, machine calme) |
| 3.3 | AUD-21 | Mettre en cache la courbe de performance d'un portefeuille (par jour) et les signaux de l'IA (par symbole et par séance) ; mesurer sous 30 sessions | M | — | `GET /portfolios/{id}/performance` et `GET /ai/market-signals/{s}` < 1 s au p95 sous 30 sessions ; aucun 504 |

**État au 26/11/2026 (EXT-241, PR #108, ADR-108 D16 et D17 ; mesures : `docs/rapport/rapport-ext241.md` § 3) :**

- 3.1 (AUD-11) **atteint** : Marchés en anonyme, 1 requête ; 30 sessions, 0 × 429 (458 avant).
- 3.2 (AUD-12, AUD-13) **en partie** : courbe, répartition et pouls du tableau de bord lus à l'approche, catalogue complet après le premier affichage. Tableau de bord à 13 requêtes sur téléphone, 15 à 1 440 px : chaque lecture restante sert un contenu visible en haut. Lighthouse : tableau de bord 95, stratégies 98, marchés 94, Agent IA 93.
- 3.3 (AUD-21) **en partie** : signaux de l'IA 14 ms au p95 ; aucun 504 (43 avant). Performance d'un portefeuille à 1 793 ms au p95 (12 ms en médiane) : les premiers calculs de la journée.

## Lot 4 — Expérience et démonstration

| Ordre | Anomalies | Travail | Complexité | Dépend de | Critères d'acceptation |
|---|---|---|---|---|---|
| 4.1 | AUD-10 | Créer par l'interface les données de démonstration (liste dans `10`) ; faire écrire les parcours sur des comptes de test, pas sur l'administrateur de démonstration ; vider l'historique Dali du trader (autorisation) | S | 0.5 | Chaque page du périmètre montre un contenu réel avec le compte de son rôle |
| 4.2 | AUD-31 | Feu de risque visible au-dessus du pied fixe du ticket à 1 440 × 900 | S | — | Capture à 1 440 × 900 : feu de risque visible sans défiler |
| 4.3 | AUD-30, AUD-33 | Même précision pour une même grandeur (variations à 2 décimales ; frais aux décimales de la devise) | S | — | Plus de « 0,0 % » à côté de « +0,03 % » ; colonne des frais à 2 décimales |
| 4.4 | AUD-17 | Info-bulle visible ou libellé court « Dali » dès 1 280 px | S | — | Capture à 1 440 px : libellé ou info-bulle |
| 4.5 | AUD-32, AUD-36 | Bouton principal bleu et en-tête commun sur le stress testing ; ordre des titres de `/admin/statistics` | S | — | Accessibilité 100 sur `/admin/statistics` |
| 4.6 | AUD-27, AUD-34 | Liste des places à 320 px ; `robots.txt` | S | — | 0 débordement à 320 px ; SEO 100 |
| 4.7 | AUD-18 | Intervalles de prédiction calibrés ou nommés par leur couverture mesurée | M | — | Couverture mesurée ≈ niveau affiché (±5 points) |
| 4.8 | AUD-38 | Nom accessible du bouton « Affiché » qui contient le texte visible | S | — | axe : 0 `label-content-name-mismatch` sur `/portfolios` |

## Conditions avant toute nouvelle fonctionnalité (EXT-239 et suivantes)

1. Lot 0 terminé et vérifié (aucune donnée financière dont la provenance affichée est fausse).
2. AUD-03 corrigé, ou le volume relatif retiré de l'écran.
3. `task check` vert sur `main` (AUD-06) et vérification locale complète notée (AUD-07).
4. Marge de Dali ≥ 2 questions sur chaque jeu (AUD-08), pour que les nouveaux écrans ne cassent pas le build.

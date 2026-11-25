# Rapport EXT-240 — Corriger ce que l'audit EXT-238 a trouvé (lots 0, 1, 2 et 4)

- **Demande :** [`docs/demandes/2026-11-24-ext240.md`](../demandes/2026-11-24-ext240.md) · **Décisions :** [ADR-107](../decisions/ADR-107-corrections-audit-ext238.md) · **Audit de départ :** [`docs/audit/ext238/`](../audit/ext238/) (PR #95, fusionnée le 24/11/2026).
- **Livraison :** une PR par lot, fusionnée une par une, chacune mise en ligne et vérifiée sur la plateforme réelle (ADR-032, sans CI) : `fix/ext240-lot0-provenance`, `fix/ext240-lot0-secrets`, `fix/ext240-lot1-donnees-marche`, `fix/ext240-lot2-qualite`, `fix/ext240-lot4-demonstration`.
- **Lecture :** « vérifié » = mesuré ou observé sur la plateforme réelle ou par un test qui passe ; « non vérifié » est dit chaque fois. Chaque anomalie : avant, correction, test, preuve.

## Ce que je dois savoir

- **Mot de passe des comptes de démonstration** : il a changé (lot 0, AUD-02). Il se lit dans le fichier `.env` à la racine du projet, variable `DEMO_ACCOUNTS_PASSWORD`. Il n'est écrit nulle part ailleurs. Les huit secrets d'exemple ont été remplacés : toute session ouverte avant le 24/11 15:36 UTC a dû se reconnecter (nouvelle clé de signature des jetons).
- **Tunnel des enseignants** (`https://3c3cp945-5443.eun1.devtunnels.ms`) : répond, vérifié le 24/11 à 22:15 UTC : `/` 200, `/login` 200, `/api/v1/health` 200 (base « UP »). Les ports de l'interface sont liés à `127.0.0.1` : le tunnel passe par la machine elle-même, il n'est pas touché ; le réseau local, lui, n'atteint plus l'interface.
- **Données de démonstration créées par l'interface** (Playwright, comme un utilisateur, aux valeurs du moment, 24-25/11 entre 23:42 et 00:12 UTC), gardées par les séries (ADR-107 D15) :

| Compte | Créé | Où le voir |
|---|---|---|
| Analyse (`analyste@…`) | deux portefeuilles modèles publiés : « Démonstration — Technologie américaine » (AAPL 60 %, MSFT 40 %), « Démonstration — Valeurs défensives » (KO 50 %, JPM 50 %) | Structuration › Portefeuilles modèles |
| Analyse | deux stress tests publiés, scénario « Hausse des taux » : « Hausse des taux — BIAT », « Hausse des taux — Banque Zitouna » (banque islamique) | Stress tests publiés (tous les rôles) |
| Analyse | une étude de provisionnement, triangle RAA (« Responsabilité civile américaine ») | Actuariat › Provisions ; Mes analyses |
| Trader (`trader@…`) | un portefeuille personnel « Démonstration du jour », ouvert le 24/11 à 23:59 UTC, en USD | Portefeuilles |
| Trader | trois instruments suivis : AAPL, MC, GC | Tableau de bord, Marchés, Trader |
| Trader | un backtest « KO du 03/11/2021 au 03/11/2026 » et une prédiction de KO gardée | Stratégies ; Mes analyses |
| Trader | le niveau 1 de la Salle des jeux, « Le marché tranquille », joué jusqu'au rapport (réussi) | Salle des jeux |
| Admin (`admin@…`) | une annonce aux traders, « Bienvenue dans la salle de marché » | Annonces ; cloche du trader |

- **Le portefeuille « Démonstration du jour »** a été ouvert le 24/11 : pour la soutenance, ouvrez-en un le jour même (bouton « Ouvrir un portefeuille »), c'est ce que recommande `10-final-verdict.md`.
- **Non fait, faute d'accord écrit** : vider l'historique de Dali du compte trader (212 conversations de mesure). C'est une suppression : dites-le si vous la voulez.

## 1. Lot 0 — Provenance des exécutions (PR `fix/ext240-lot0-provenance`)

### AUD-01 (P0) — Des exécutions faites aux prix d'un rejeu comptées comme réelles

- **Avant.** Le 08/11 à 19:41, un parcours de test a basculé le moteur Réel différé → Rejeu historique → Simulé → Réel différé. Les ordres en attente des six portefeuilles d'exemple se sont exécutés aux prix d'une séance de 2024 : AAPL vendu 221,49 USD, JPM acheté 208,75 USD. Tout changement de mode exécutait, sans le dire, les ordres en attente et les protections de tous les comptes aux prix du nouveau mode.
- **Correction (ADR-107 D2 à D5).**
  1. Un ordre et une protection gardent le mode du prix de leur passage (V97) et ne sont jugés qu'avec un prix de ce mode. Sinon l'ordre reste en attente, raison `MARKET_MODE_CHANGED`, et son propriétaire reçoit une fois la notification « Ordre suspendu ». Il reprend seul au retour de son mode. Une stratégie en direct ne passe aucun ordre tant que le prix n'est pas réel.
  2. Un portefeuille dit « provenance mixte » (`executionProvenance` dans l'API, une ligne sous le titre à l'écran).
  3. Les six portefeuilles d'exemple sont **retirés** (gardés en base pour l'audit, invisibles) et **remplacés** par un nouvel exemple exécuté aux prix réels, par `task demo:examples:replace` (requête SQL versionnée + `seed_story.py replace-examples`, rejouable).
  4. Les parcours qui changent le mode tradent avec un client de parcours ; la série vérifie avant/après qu'aucun compte qui n'est pas de parcours n'a été exécuté hors du mode réel (`task db:provenance-guard`).
- **Tests.**
  - `ExecutionProvenanceIntegrationTest.aReplayPriceNeverExecutesAnOrderPlacedOnARealPrice` : **échoue sans la correction** (« expected: PENDING but was: FILLED », l'ordre s'exécute au prix rejoué de 60), passe avec. Six autres tests du même fichier : prix simulé, notification unique, protection non déclenchée, ordre posé pendant un rejeu, portefeuille mixte, exécution en Simulé dans l'API.
  - `ExamplePortfolioIntegrationTest` : un exemple retiré disparaît avec ses exécutions et un nouveau le remplace ; un portefeuille personnel ne se retire pas (422). `ProductionEnvironmentIntegrationTest` : la route de retrait n'existe pas en production.
  - `PriceModeTest` (le mode d'une source), `ExecutionProvenanceLine.test.tsx`, `price-provenance.test.ts`, `test_seed_story.py` (lecture de la liste à retirer).
  - Parcours réel `simulation-settings.spec.ts` « un changement de mode suspend les ordres en attente au lieu de les exécuter » : un client de parcours, un ordre limité posé en Réel différé reste suspendu pendant le Simulé, un achat au marché passé pendant le Simulé est marqué Simulé, le portefeuille dit « provenance mixte », l'historique montre les deux sources, la notification est arrivée.

### AUD-04 (P2) — La provenance du prix d'une exécution n'était pas exposée

- **Avant.** `executions.price_source` existait depuis V94 (18/11) mais `GET /api/v1/executions` ne rendait que prix, montant et commission.
- **Correction (ADR-107 D1).** Champs ajoutés : `priceSource`, `priceMode`, `priceQuotedAt` (nouvelle colonne V97), `referencePrice`, `spreadCost`, `impactCost` ; colonne « Source du prix » dans l'historique, et dans le détail d'une exécution : source, mode, heure du prix, cours de référence, coûts de fourchette et d'impact. Avant le 18/11 : « Source non enregistrée (avant le 18/11/2026) », jamais une source devinée.
- **Tests.** `ExecutionProvenanceIntegrationTest.eachExecutionShowsTheSourceAndTheModeOfItsPrice` (une exécution en Réel différé et une en Simulé, par l'API), `TransactionsPage.test.tsx` (colonne et détail, « Non enregistrée »).

### AUD-06 (P2) — `task typecheck` rouge sur `main` (corrigé dans cette PR, ADR-107 D6)

- **Avant.** mypy : `tests/test_boe_results.py:23`, comparaison d'un tuple de float à un tuple de `pytest.approx` ; reproduit au début de la session (`task typecheck`, code 201).
- **Correction.** Deux assertions séparées, mêmes valeurs, même précision. `task typecheck` vert.

### Correction des données (AUD-01, § 0.5 de la feuille de route)

- **Sauvegarde avant tout changement** : `pg_dump` du schéma `core` dans `backups/ext240/20261124T135941Z-core-avant-lot0.dump` (21,7 Mo, format personnalisé), relu par `pg_restore --list` : 88 tables de données listées, dont `executions_2026_11`, `orders`, `portfolios`, `portfolio_transactions`, `audit_logs_2026_11`. Le dossier `backups/ext240/` n'est pas touché par la rotation des 7 sauvegardes.
- **V97** appliquée au déploiement de core-api (colonnes ajoutées seulement).
- **`task demo:examples:replace`**, le 24/11 à 14:36 UTC (après l'ouverture de New York : l'exemple pose une vente stop sur AAPL, qui suppose la position achetée) : « Portefeuilles d'exemple exécutés hors du mode réel : 6 » ; « concurrent3, admin, trader, debutant, concurrent2, concurrent1 : 11 ordres chacun ». Relancée aussitôt : « 0 … aucun portefeuille d'exemple à remplacer » (rejouable).
- **Vérifié en base** : les six anciens exemples portent `retired_at` et leur raison, six lignes `PORTFOLIO_RETIRED` au journal d'audit chaîné, aucune stratégie en direct encore active sur un exemple retiré ; les six nouveaux n'ont que des sources `REAL_DELAYED` et `COMPUTED_FROM_CURVE`, et leurs deux ordres en attente (achat limité JPM, vente stop AAPL).
- **Vérifié par l'API, compte trader** : l'ancien exemple répond 404 ; l'historique (11 lignes) ne contient ni vente AAPL à 221,49 ni achat JPM à 208,75 ; le nouvel exemple dit `executionProvenance = {modes: [REAL_DELAYED], unrecordedCount: 0, isMixed: false}`. **Critère de `08` § 0.5 tenu.**
- **Ce qui reste** : les exécutions hors mode réel des clients synthétiques (115) et des comptes de test supprimés (18) restent en base ; elles disent « Source non enregistrée ». Les notifications « Ordre exécuté » du 08/11 restent dans la cloche des comptes concernés (messages datés, en ajout seul côté utilisateur) : elles mènent désormais à un portefeuille introuvable.

### Relecture indépendante n° 1 (finance)

Sous-agent qui n'a vu que le code modifié, les tests et la base (lecture seule). Verdicts : chemin d'exécution hors mode **défaut** (trois trous étroits), mode d'une source **défaut** (instruments sans fournisseur), champs exposés **justes** (deux défauts d'écran), résumé « mixte » **juste**, retrait **doute latent**, garde et requête de retrait **doute**. Neuf défauts, tous traités sauf un, détaillés dans l'ADR-107 D7 :

| Avis du relecteur | Suite |
|---|---|
| D1 Vente de protection et ordre de stratégie relisent le prix après la décision | corrigé, testé (`aProtectionSaleDecidedOnARealPriceDoesNotLeaveAtAReplayPrice`) |
| D2 Changer une protection la rattache au mode du moment | corrigé, testé (`aProtectionSetOnARealPriceIsNotChangedDuringAReplay`) |
| D3 Taux de conversion d'un autre mode | corrigé |
| D4 Instruments sans fournisseur cotés Simulé en Réel différé | corrigé (libellé « Mode du prix », stratégie selon le mode du moteur, garde selon la règle) ; testé (`aStrategyPlacesNoOrderWhileTheEngineReplaysAndDecidesOnceItIsBackToReal`) |
| D5 Garde trop large, pas lancée après un échec | corrigé |
| D6 Alerte de risque d'un exemple retiré | corrigé (latent) |
| D7 Coûts arrondis dans le détail | corrigé |
| D8 Bornes des périodes du journal | corrigé (marge de 10 s) |
| D9 `task seed:demo` suspendrait les ordres réels | **avis gardé, non corrigé** : c'est l'effet voulu de la règle (mieux que de les exécuter aux prix rejoués) ; à savoir avant de relancer `seed:demo` |

### Tests modifiés (aucun supprimé, affaibli ni sauté)

| Test | Changement | Raison |
|---|---|---|
| `OrderResultTest` | `Execution.of` reçoit le dernier prix (prix, source, heure) en un seul objet | signature changée (ADR-107 D1) ; mêmes valeurs vérifiées |
| `NotificationsIntegrationTest.theChoiceOfEachTypeIsAppliedByTheServerAndAudited` | 9 → 10 types de notification | type `ORDER_SUSPENDED` ajouté |
| `LiveStrategyIntegrationTest` (mise en place) | l'état du fil dit « Réel différé » | une stratégie ne décide qu'avec le moteur en Réel différé ; un test ajouté prouve le contraire en rejeu |
| `TransactionsPage.test.tsx` | aucun changement d'un test existant ; un test ajouté | — |
| `test_boe_results.py` | une assertion sur un tuple → deux assertions | AUD-06 (mypy) ; mêmes valeurs, même précision |
| fixtures (`fake-portfolios.ts`, `fake-trading.ts`, `fake-transactions.ts`, `arena.json`, `e2e/interface-portfolios.ts`, `order-analysis.test.ts`) | champs ajoutés du contrat | le serveur les rend désormais |
| `simulation-settings.spec.ts` | un parcours ajouté | prouve AUD-01 sur la plateforme réelle avec un client de parcours |

Hors tests, deux réglages d'outillage : `playwright-report-audit` et `playwright-report-restore` ajoutés aux dossiers ignorés par Prettier et ESLint (rapports générés : `task lint` était rouge après un `task audit:site`).

## 2. Lot 0 — Secrets et réseau (PR `fix/ext240-lot0-secrets`)

### AUD-02 (P1) — Huit secrets à leur valeur d'exemple publiée, interface ouverte au réseau local

- **Avant.** `.env` et `.env.example` avaient la même valeur pour les mots de passe PostgreSQL (superutilisateur et quatre rôles), Redis, Grafana et des comptes de démonstration ; `web` écoutait sur `0.0.0.0:5173` et `0.0.0.0:5443`.
- **Correction (ADR-107 D8).** `task env:rotate` : copie chiffrée de l'ancien `.env` hors du dépôt (phrase de passe dans le trousseau de macOS), valeurs aléatoires de 32 octets, `ALTER ROLE` en une transaction sans trace dans le journal ni `pg_stat_statements`, nouvelle paire de clés des jetons, conteneurs redémarrés un par un sans toucher aucun volume, mot de passe de Grafana remis, mot de passe des comptes de démonstration changé par l'API (et recopié sur les 200 clients synthétiques). `web` publié sur `127.0.0.1` par défaut (`WEB_BIND`). Rien n'a été affiché ; le mot de passe des comptes de démonstration est dans `.env` seulement.
- **À savoir.** La nouvelle paire de clés des jetons a **déconnecté tout le monde** le 24/11 vers 15:36 UTC (attendu) ; pendant environ cinq minutes, les services pas encore redémarrés ont vu leurs connexions refusées (471 refus d'authentification dans le journal de PostgreSQL entre 15:36 et 15:41 UTC).
- **Preuves (vérifié le 24/11).**
  - Comparaison `.env` / `.env.example` par un script qui n'affiche que des noms : **0 des 8 valeurs identiques**, toutes de 43 caractères.
  - `docker ps` : **aucun port sur 0.0.0.0 ni ::** ; `https://localhost:5443` : 200 ; l'adresse du réseau local du Mac, port 5443 : connexion refusée (code 000).
  - Tunnel des enseignants (transfert de port de VS Code, par localhost) : 200 sur `/`, `/login`, `/api/v1/health` avant **et** après.
  - Anciens mots de passe refusés : PostgreSQL depuis le réseau Docker (superutilisateur et rôles), Redis (`WRONGPASS`), Grafana (401), connexions `admin`, `trader` et un client synthétique (401) ; les nouveaux acceptés (200).
  - `task env:rotate` relancé : « Aucun secret à sa valeur d'exemple : rien à changer », aucune nouvelle copie, aucune nouvelle paire de clés.
  - Série réelle complète **après** la rotation : **311 réussis, 0 échec** (42,8 min), garde de provenance 0.
- **Test qui la reproduit.** Le script de comparaison (noms seulement) qui trouvait les 8 noms au début de la session et n'en trouve plus aucun ; les refus des anciens mots de passe ci-dessus.
- **Erreur de ma part, sans conséquence.** Une commande de vérification a relancé `task env:rotate` par mégarde (redirection mal écrite) ; elle s'est arrêtée avant d'exécuter le script (une seule copie chiffrée existe, celle de 15:36:03 UTC, et aucune autre paire de clés n'a été créée).

### Relecture indépendante n° 2 (sécurité)

Sous-agent en lecture seule (4 connexions à l'API, une par compte), sans affichage d'aucune valeur. Verdicts : valeurs, refus des anciens mots de passe, ports, absence de secret dans le dépôt, les images et le bundle **justes** ; fuites possibles **défaut faible** ; retour arrière **défaut moyen**. Six défauts : quatre corrigés (transaction unique et rien au journal en cas d'échec, vrai script de retour arrière, fichier temporaire en 600, arrêt sans action quand il n'y a rien à faire), deux notés comme limites (phrase de passe et mot de passe de Grafana un instant dans les arguments d'un processus ; frontière de confiance = groupe Docker). Détail : ADR-107 D8.

## 3. Lot 1 — Données de marché justes (PR `fix/ext240-lot1-donnees-marche`)

### AUD-03 (P1) — Volumes gonflés, deux volumes de séance, volume relatif faux

- **Avant.** Médiane du volume réel de KO 132 M contre 15,3 M dans l'historique Yahoo (×8,6) ; sur la fiche de KO, « Volume de la séance 29 988 173 » et une bougie du jour à 490 466 774 ; volumes relatifs de 10 à 19.
- **Cause prouvée.** Yahoo publie le volume cumulé de la séance dans sa réponse détaillée et **aucun** (0) dans sa réponse groupée ; le fil prenait l'écart avec la lecture précédente même sans volume : la lecture détaillée suivante recomptait tout le volume du jour.
- **Correction (ADR-107 D9, F-MKT-11, F-MKT-22).**
  1. Une lecture sans volume garde le dernier volume connu de la séance ; l'écart se prend sur la lecture précédente de la même séance ; la première lecture d'une séance compte tout le cumul (la bougie D1 vaut le volume publié : un seul volume par séance).
  2. Chaque soir à 22 h UTC, official-data remet les séances **terminées** des 7 derniers jours au volume journalier publié par Yahoo (un instrument peu regardé n'a que des réponses groupées, sans volume).
  3. Recalcul versionné et rejouable `task data:rebuild-real-candles` après une sauvegarde des 17 532 bougies concernées (`backups/ext240/20261124T164132Z-candles-d1-real-avant-lot1.csv.gz`, compte relu) : 990 instruments relus chez Yahoo, 0 sans réponse ; 14 970 puis 14 164 bougies D1 de séances terminées remises au volume publié.
  4. Volume relatif sur les séances terminées seulement, avec au moins 20 séances de volume publié dans l'habitude.
- **Tests.** `test_a_reading_without_volume_never_makes_the_next_one_count_the_day_twice` (lectures 1 000 → 0 → 1 500 : bougie D1 de 1 500, cotation qui garde 1 000 puis 1 500) **échoue sans la correction** (« assert 0 == 1000 » sur le volume de la cotation) ; `test_session_volume.py`, `test_real_volume_reconciliation.py`, `test_the_session_in_progress_is_never_compared_to_whole_sessions`, `test_a_synthetic_history_without_volume_is_not_a_habit`.
- **Preuves (vérifié le 24/11).** Médiane du volume réel du 03/11 au 21/11 contre l'historique Yahoo : KO 18,4 M contre 15,7 M (+17 %), XOM 14,3 M contre 12,8 M, MC 626 k contre 535 k, JPM 7,1 M contre 6,2 M, AAPL 44,7 M contre 38,8 M : **dans ±50 %** (critère de `08`). Volume relatif (statistiques de 17:18 UTC) : médiane 1,07 sur une semaine, 1,12 sur un mois, 1,09 sur un an ; 90 % des valeurs sous 1,72. Fiche de KO : un seul volume chiffré (la cotation dit « non disponible » tant que le fournisseur n'a pas publié de cumul par sa réponse détaillée).
- **Ce qui reste (écrit, non masqué).** (a) Les bougies M1, M5 et H1 du 03/11 au 24/11 gardent leur volume : aucune source ne permet d'en reconstituer la répartition dans la journée. (b) La séance du 24/11 des places d'Asie garde le double compte d'avant la mise en ligne tant que Yahoo n'a pas complété sa barre du jour (ses prix manquent encore) ; le rapprochement du soir la reprend dès qu'elle l'est (fenêtre de 7 jours). En attendant, le volume relatif « 1 jour » de ces places est trop haut (médiane 3,0 sur 143 instruments). **Aucun écran n'affiche le volume relatif** : l'audit l'a lu dans l'API (`overview/movers`), l'interface ne le montre pas.

### AUD-05 (P2) — Bougies de l'obligation datées le dimanche

- **Avant.** UST-2031 : bougies les 15 et 22/11 (dimanches), vendredis 13 et 20 absents ; risque du portefeuille d'exemple arrêté au 19/11 le 24/11.
- **Cause.** Le prix calculé sur une courbe était daté de minuit UTC, donc la veille au soir à New York.
- **Correction.** Daté de midi UTC du jour de la courbe ; bougies D1 réelles des 29 obligations depuis le 02/11 recalculées sur les courbes enregistrées : 462 écrites, 32 mal datées retirées.
- **Tests.** `test_a_monday_curve_dates_the_bond_on_monday_in_new_york_and_never_on_a_weekend` ; `test_a_bond_is_priced_on_the_latest_official_curve_and_the_day_before_closes` (heure attendue changée : midi UTC).
- **Preuves.** 0 bougie D1 réelle d'obligation un samedi ou un dimanche depuis le 02/11 ; UST-2031 : 12, 13, 16, 17, 18, 19, 20, 23/11 ; la relecture indépendante a recalculé les 462 prix sur les courbes : **0 écart**. Risque du portefeuille d'exemple du trader : fenêtre jusqu'au **23/11** (dernière séance close) le 24/11, au lieu du 19/11.

### AUD-16, AUD-23, AUD-24 (P3)

- **AUD-16** : `Decimal.normalize()` écrivait `2.4E+2` ; remplacé partout dans market-engine (`without_trailing_zeros`). Test `test_decimals.py` ; la relecture a lu 9 réponses de bougies : 0 valeur en « E ».
- **AUD-23** : sans clôture de l'indice le jour même, son rendement d'un jour n'est plus rendu ; l'écran écrit « pas encore de cours ». Tests `test_without_a_close_of_the_index_today_its_one_day_return_is_left_out`, `PerformanceCard.test.tsx`. Limite notée par la relecture : un jour férié de la place de l'indice en semaine, l'écran dit aussi « pas encore de cours » au lieu de 0 %.
- **AUD-24** : « sans délai chez Yahoo », et le texte long dit que Floorlight relève le cours par intervalles ; jamais « temps réel » seul. Tests `quote-freshness.test.ts`, `RealDelayedMode.test.tsx` (libellé changé).

### Non fait dans ce lot

- **AUD-29** (réimportation planifiée BCE, BRI, OCDE) : demande un nouveau téléchargement planifié de trois jeux ; reporté (P3), les indicateurs restent datés par leur période et le tableau de bord le signale.

### Relecture indépendante n° 1, second passage

Logique des volumes, obligations et notation fixe **justes** ; données du 24/11 et séances peu regardées **fausses** au premier passage ; volume relatif **logique juste, données fausses**. Suite : rapprochement du soir, séances terminées seulement, habitude publiée (corrigés) ; séance du soir du CME chez Yahoo (même volume publié deux jours, recopié tel quel), jour férié de l'indice, deux obligations tunisiennes simulées le week-end (notés). Détail : ADR-107 D9.

### Tests modifiés

| Test | Changement | Raison |
|---|---|---|
| `test_only_real_quotes_make_candles_dated_at_the_provider_time` | volume attendu 250 000 → 1 250 000 | règle nouvelle du critère de `08` § 1.1 : la première lecture d'une séance compte tout son cumul (la bougie D1 vaut le volume publié) |
| `test_a_bond_is_priced_on_the_latest_official_curve_and_the_day_before_closes` | heure attendue 00:00 → 12:00 UTC | AUD-05 |
| `quote-freshness.test.ts`, `RealDelayedMode.test.tsx` | « temps réel » → « sans délai chez Yahoo » | AUD-24, libellé changé |

## 4. Lot 2 — Qualité et chaîne de vérification (PR `fix/ext240-lot2-qualite`)

### AUD-08 (P2) — Dali sans marge sur son évaluation

- **Avant.** Principal 98/101 pour un seuil de 97 % (0 question de marge) ; inédit-2 24/30 pour 80 % (0 de marge). Les trois échecs du jeu principal étaient une seule question en trois langues (« comment est calculé le score de l'Arène ») ; l'audit nommait le classement F-ARN-01 contre le guide § 4.2.
- **Correction (c375baca, ADR-107 D11), des règles générales, pas une réponse par question.**
  1. Une question de calcul veut la formule : le titre exact d'une définition du glossaire ne l'emporte plus (Q011, Q036, Q046 ; titre de la fiche F-ARN-01 précisé).
  2. Une suite « et la version Monte Carlo ? » demande une variante du sujet précédent : le titre exact est celui qui garde ce sujet (« VaR Monte Carlo »), pas le Monte Carlo des stress tests ; seuls « version », « variante », « variant » ouvrent cette lecture.
  3. « stop loss » et « take profit » restent tels quels (« loss » devenait « perte »).
  4. Une page publique prend son nom de la barre publique (« Apprendre ») ; l'aperçu « sans compte » de l'Académie (`/learn`, `/learn/lecon-exemple`) est réservé au visiteur : Dali ne répond qu'à un compte connecté, qui lit ses leçons dans l'Académie.
  5. La prime d'une option nomme ses deux sortes (« call ou put », V98).
- **Preuve (`DaliEvaluationIntegrationTest`, seuils inchangés : 0,97 ; 0,93 ; 0,93 ; 0,80 ; 0,75 ; 1,0).**

| Jeu | Avant (audit ; contrôle et inédit-3 : premier passage du lot) | Après | Minimum pour passer | Marge |
|---|---|---|---|---|
| Principal (101) | 98 | **101** | 98 | 3 |
| Contrôle (30) | 29 | **30** | 28 | 2 |
| Inédit-2 (30) | 24 | **26** | 24 | 2 |
| Inédit-3 (20) | 16 | **18** | 15 | 3 |
| Inédit (15) | 15 | 15 | 14 | **1** |
| Rôles | 100 % | 100 % | 100 % | **0** |

- **Ce qui reste, et pourquoi.** Deux jeux ne peuvent pas avoir deux questions de marge sans baisser leur seuil : à 93 %, un jeu de 15 questions n'en tolère qu'une fausse ; le jeu des rôles exige 100 % (un rôle qui lit ce qu'il ne doit pas lire est une faille). Les agrandir avec des questions écrites maintenant, après avoir vu le moteur, leur ôterait leur caractère « inédit » : ils restent tels quels (décision prudente, ADR-107 D11). Encore ratées : T002, T004, T018, T021 (inédit-2), U002, U005 (inédit-3), surtout de la derja et des fautes de frappe.

### AUD-09 (P2) — Fiches du glossaire sans méthode, données, source ni norme

- **Avant.** 129 fiches sur 266 sans les quatre champs, dont 75 affichées en bulle (shap-value, lime, expected-shortfall, historical-var, sortino-ratio…) ; aucune bulle sur SHAP et LIME dans le panneau « Explicabilité » de l'agent.
- **Correction (03fc691b, ADR-107 D10).** Migration V98 : les 129 fiches, d'abord les 75 affichées. Chaque norme cite une publication (Lundberg et Lee, NeurIPS 2017 ; Ribeiro, Singh et Guestrin, KDD 2016 ; Artzner et al. 1999 ; Mack 1993…), un texte réglementaire (Bâle, IFRS 9, circulaires de la BCT, AAOIFI, IFSB, FIPS 180-4) ou la fiche de `docs/formules.md` ; un concept de la plateforme dit « définition interne de Floorlight » et cite son ADR. Chaque identifiant de fiche, fichier et fonction cité a été vérifié dans le dépôt ; 14 textes ont été corrigés avant la migration parce que le code disait autre chose. Un bloc de contrôle refuse d'appliquer V98 si une fiche visée reste incomplète. Bulles « Contribution SHAP » et « LIME » rendues.
- **Tests.** `GlossaryIntegrationTest.everyTermSaysHowWhatFromWhereAndAgainstWhichStandard` (échoue avant : 129 × 4 champs vides ; SHAP et LIME citent leur publication) ; `AiAgentPage.test.tsx` « explique SHAP et LIME par leur fiche du glossaire » (échoue avant : les bulles n'existent pas).
- **Preuve (plateforme réelle, 24/11 19:25 UTC).** Flyway : « Successfully applied 1 migration » (V98) ; `core.glossary_terms` : **0 fiche incomplète sur 266** ; `GET /api/v1/glossary` : la norme de shap-value cite Lundberg et Lee, celle de lime Ribeiro, Singh et Guestrin. La fixture de l'interface est réexportée de l'API (seuls les quatre champs de 129 fiches et une définition changent).

### AUD-25 (P3) — Les questions partent chez un fournisseur externe sans que l'écran le dise

- **Correction (07a61ef4, ADR-107 D11).** core-api lit le fournisseur dans l'adresse configurée (`DaliModelProvider` : Groq, modèle de ce poste, ou l'hôte ; jamais la clé) et le rend dans la réponse que le panneau charge déjà avant la première question (`writer`, ajouté au contrat ; aucune requête de plus). L'accueil du panneau et de `/dali` dit : « Pour rédiger la réponse, votre question est envoyée à Groq, fournisseur de modèle de langue externe. N'y écrivez pas de données personnelles. », avec le lien « Ce qui est envoyé » vers la nouvelle méthode « Dali, l'assistant » de la page Sources (la question, les précédentes, la page, le rôle, les passages ; jamais les chiffres du compte, lus sans modèle — vérifié dans `DaliAssistant` : les tours précédents ne portent que la question et le titre de sa source).
- **Tests.** `DaliModelProviderTest` (4), `DaliSuggestionsIntegrationTest` (champ présent, nul sans modèle), `CoreApiIntegrationTest` (contrat), `DaliButton.test.tsx` (Groq nommé avant la première question, lien ; moteur seul ; phrase prudente sans réponse).
- **Preuve.** `GET /api/v1/dali/suggestions` en trader sur la plateforme réelle : `{"provider": "Groq", "isExternal": true}`.

### AUD-14 (P3) — 400 au lieu de 403 pour un rôle interdit

- **Avant.** TRADER `POST /api/v1/admin/announcements {}` → 400 avec les champs attendus (audience, title, body), sur 78 routes d'écriture.
- **Correction (e99f17ba, ADR-107 D12).** Un intercepteur MVC évalue la règle `@PreAuthorize` de la route avec le même gestionnaire, avant la lecture du corps ; la sécurité des méthodes la vérifie encore. Aucune des 80 règles ne lit un argument.
- **Test durci.** `EndpointRoleMatrixIntegrationTest` exige 403 (et plus seulement « pas de 2xx ») pour chaque écriture interdite.
- **Preuve.** Plateforme réelle : la même requête → **403 FORBIDDEN**, « Vous n'avez pas la permission d'effectuer cette action. », sans nom de champ.

### AUD-20 (P3) — Export du portefeuille d'un autre compte : 200 et fichier vide

- **Correction (37605c72).** Même vérification que la page de l'historique.
- **Test.** `ExecutionExportIntegrationTest.anotherAccountsPortfolioIsNotFoundNotAnEmptyFile`.
- **Preuve.** Plateforme réelle : le trader qui exporte le portefeuille de l'administrateur → **404 PORTFOLIO_NOT_FOUND** ; l'administrateur exporte le sien → 200 (12 lignes).

### AUD-19, AUD-22, AUD-26, AUD-37 (P3)

- **AUD-19** : la fiche F-STR-02 écrit la convention du code (n = séances = rendements, le premier depuis le capital) ; code inchangé.
- **AUD-22** : `TRADING_DAYS_PER_YEAR` défini une fois dans l'interface (05429c24) ; `git grep "TRADING_DAYS_PER_YEAR = " apps/web/src` : une définition. Le découpage des quatre fichiers de plus de 450 lignes attend leur prochaine modification (feuille de route).
- **AUD-26** : `task audit:site` lit `.env` ; axe contrôle le thème réel de chaque espace (686bf2cd).
- **AUD-37** : `linkFromMailpit` attend le dernier e-mail de l'objet attendu (686bf2cd).

### AUD-35 (P3) — Problèmes de CSP signalés sur sept pages

- **Avant.** Lighthouse « Bonnes pratiques » 96 : audit `inspector-issues`, type « Content security policy », sans détail.
- **Identification.** Un script de relevé (Playwright, mot de passe lu dans `.env` sans l'afficher) écoute l'événement `securitypolicyviolation` sur les sept pages de l'audit, plus le tableau de bord et Marchés : **une seule violation**, `script-src` « eval », depuis le fichier `schemas-*.js`, sur exactement les sept pages qui ont un formulaire. Cause lue dans zod 4 : au premier schéma d'objet, zod essaie `new Function("")` pour savoir s'il peut générer du code ; l'erreur est rattrapée, mais la CSP la signale (le code de zod le dit lui-même).
- **Correction (ADR-107 D13).** `z.config({ jitless: true })`, posé avant tout schéma (`shared/lib/zod-config.ts`, importé en premier) ; la CSP n'est pas assouplie.
- **Test.** `zod-config.test.ts` : aucun appel à `Function` au premier schéma, validation toujours juste ; **échoue sans la configuration**.
- **Preuve.** Après la mise en ligne `en-ligne-ext240e` (24/11 22:05 UTC), même relevé : **0 violation** sur les neuf pages (sept de l'audit, tableau de bord, Marchés).

### Audit du site (AUD-26)

- `task audit:site`, 24/11 20:16 → 20:32 UTC : **15,7 min** (avant : arrêté par le délai de 30 min, mot de passe vide) ; parties visiteur, client et administrateur menées jusqu'au bout. Les 15 faux constats de contraste en thème sombre forcé ont disparu.
- Constats restants, tous déjà au registre et prévus au lot 4 : débordement de 6 à 8 px à 320 px sur `/markets/places` (AUD-27) ; nom accessible du bouton « Affiché » sur `/portfolios` (AUD-38). Le critère « vert » sera atteint au lot 4, qui les corrige ; l'outil, lui, est réparé.

### Relecture indépendante n° 3 (UX, lot 2)

Le relecteur n'a vu que les captures (1 440, 768, 390 px, thème de chaque espace), la grille de `docs/02` § 11, le code modifié et ses tests. Notes : accueil de Dali **7/10**, bulle SHAP de l'agent **7/10**, méthode « Dali » de Sources **6/10**. Avis et suite :

| Avis du relecteur | Suite |
|---|---|
| La méthode Sources dit « cite sa source » ; une réponse de finance générale n'en a pas | corrigé : la phrase le dit (« sans source du site ») |
| La bulle SHAP parle de « prévision » et cite un nom de fichier ; le panneau montre la confiance de l'agent | corrigé : contexte propre au panneau sur SHAP et LIME ; **et**, en suivant ce fil, défaut plus large trouvé : V98 écrivait des noms de fichiers et de fonctions dans 102 fiches ; V99 les réécrit en langage clair, test à l'appui |
| Modèle local : « installé sur ce poste » se lit « mon ordinateur » | corrigé : « sur le serveur de Floorlight » ; test ajouté |
| Phrase trop longue (16 mots) | corrigé : deux phrases de moins de 15 mots |
| La phrase change pendant le chargement | corrigé : ligne d'attente, phrase prudente seulement sans réponse ; test ajouté |
| Paragraphe de Sources trop dense | corrigé : trois phrases |
| Une adresse de modèle illisible ferait dire « ne quitte pas la plateforme » | corrigé : fournisseur externe non reconnu ; test |
| Un hôte inconnu est affiché en clair | **gardé** : nommer l'hôte est la transparence demandée ; l'avis du relecteur est noté |
| Le repli de reformulation envoie la question non masquée | **noté** : aucun texte ne promet de masquage ; ne pas l'écrire avant d'harmoniser (ADR-107 D11) |
| Sur `/dali`, la zone de saisie sort du premier écran ; à 390 px, la barre du bas la recouvre en partie | **non corrigé dans ce lot** : défaut antérieur, hors des anomalies de l'audit ; inscrit dans « ce qui reste » |

### Seconde mise en ligne (V99, zod, corrections de la relecture n° 3)

- Images `en-ligne-ext240e` (retour : `retour-ext240e`), core-api puis web, conteneur par conteneur ; Flyway : V99 appliquée.
- `GET /api/v1/glossary` : 266 fiches, **0 nom de fichier ni de fonction**, 0 fiche incomplète.
- Série réelle complète **sans argument**, 24/11 22:20 → 23:02 UTC (41,7 min) : **311 réussis, 0 échec**, 321 sautés ; `request-budget` vert ; garde de provenance **0**. Tableau de bord du trader : 14 requêtes au premier écran, 0 × 429.

### Disque (demande du 24/11, nuit, § A.1)

- Avant : **11,4 Go** libres (« Container Free Space »), `Docker.raw` 32 Go.
- Supprimés, avec l'accord écrit de la demande : 82 étiquettes d'images des lots fusionnés et vérifiés (`retour-ext23*`, `en-ligne-ext23*`, `retour-` et `en-ligne-ext237`, `-ext240a`, `-ext240b`), une par une avec `docker image rm` ; les dossiers générés `apps/web/playwright-report-audit/` (270 Mo) et `apps/web/test-results/` (683 Mo). Gardés : les images en service, `ext240c`, `ext240d`, les étiquettes plus anciennes (hors de l'autorisation), tous les volumes, `backups/ext240/`.
- Après : **14,2 Go** tout de suite (`Docker.raw` 30 Go), **15,2 Go** au relevé suivant (23:14) : seuil atteint, constructions faites (core-api, puis `docker builder prune -f`, puis web).

### Tunnel des enseignants (§ A.3)

`https://3c3cp945-5443.eun1.devtunnels.ms`, 24/11 22:15 UTC : `/` **200** (0,85 s), `/login` **200** (0,80 s), `/api/v1/health` **200** (`{"status":"UP", … "database":"UP"}`). Le tunnel passe par la machine elle-même : limiter les ports à `127.0.0.1` (lot 0) ne le coupe pas. Rien à changer.

### Requêtes au premier affichage (invariant)

`task requests:measure`, 24/11 19:30 UTC, après la mise en ligne : trader, tableau de bord **14** au premier écran, aucun écran au-delà de 14 ; analyste, au plus **11** ; **0 réponse 429, 0 doublon**.

### Série réelle et parcours ciblés (plateforme réelle, images `en-ligne-ext240d`)

- `task test:e2e:stack` **sans argument**, 24/11 19:32 → 20:14 UTC (42,0 min) : **311 réussis, 0 échec**, 321 sautés (réservés à l'interface seule), `request-budget` compris (au plus 15 requêtes par écran, aucun 429) ; garde de provenance : **0** exécution à un prix d'un autre mode que son ordre. Après la série : `git checkout -- docs/rapport/captures/roles`.
- **AUD-37** : `task test:e2e:stack -- e2e/identity.spec.ts -g "mot de passe oublié"`, trois fois de suite : **vert les trois fois** (6,8 s, 10,9 s, 8,8 s).
- Interface : `npx vitest run` 1 879 tests verts (346 fichiers) ; core-api : `./mvnw test` 1 159 tests verts ; `npm run lint`, `npm run typecheck`, `spotless:check` verts.

## 5. Lot 4 — Expérience et démonstration (PR `fix/ext240-lot4-demonstration`)

Mise en ligne `en-ligne-ext240f` (retour : `retour-ext240f`), core-api puis web ; Flyway : V100 appliquée. Vérifications sur la plateforme réelle le 24-25/11 entre 23:15 et 00:10 UTC.

### AUD-28 (P2) — Les comptes de test comptés comme « clients réels »

- **Avant.** Population « Clients réels » : 122 clients actifs aujourd'hui, 1 365 sur 7 jours, 3 232 sur 30 jours ; aucun utilisateur humain hors démonstration.
- **Correction (9c7d7b1a, ADR-107 D14).** Marque `is_test_account` : à l'inscription, une adresse d'un domaine réservé aux essais (`.test`, `.example`, `.invalid`) ; pour l'existant, le nom « Parcours … » ou l'anonymisation sans trace au journal (le nettoyage des parcours). Population `TEST` ajoutée ; `REAL` l'exclut ; vues des jours clos redéfinies.
- **Tests.** `StatisticsApiIntegrationTest.aJourneyAccountIsATestAccountNeverARealClient` (échoue avant : le compte compte dans REAL, et TEST n'existe pas) ; `ClientPopulationTest`, `EmailIdentityTest` ; contrat dans `CoreApiIntegrationTest`.
- **Preuve.** `GET /api/v1/admin/statistics?days=30` : REAL **14 / 53 / 84** (jour, 7 j, 30 j) ; TEST 268 / 1 472 / 3 305 ; DEMO 5 / 5 / 135. Reste (écrit) : 78 comptes supprimés par un administrateur, sans preuve qu'ils viennent des parcours, restent comptés.

### AUD-10 (P2) — Démonstration vide ou effacée par les séries

- **Cause.** `clean_test_data.sql` retirait après chaque série presque tout ce que les comptes de `task seed` créaient.
- **Correction (1c673d5e, ADR-107 D15).** La série passe son début au nettoyage : sur ces comptes, seul ce qui est né depuis part. Test statique `test_demonstration_data_made_before_the_series_is_kept` (échoue avant).
- **Données créées par l'interface**, voir « Ce que je dois savoir » en tête du rapport. Leur survie à la série complète est relevée ci-dessous.

### AUD-31, AUD-30, AUD-33, AUD-17, AUD-32, AUD-36, AUD-27, AUD-34, AUD-38, AUD-18, saisie de `/dali` (P3)

| Anomalie | Correction | Test (échoue avant) | Preuve sur la plateforme réelle |
|---|---|---|---|
| AUD-31 feu de risque caché | 3271175f : après la quantité, avant les champs facultatifs | `TradePage.test.tsx` (ordre du ticket) | 1 440 × 900 : bas du feu à 812 px, pied fixe à 830 px |
| AUD-30 « 0,0 % » à côté de « +0,03 % » | fc913e00 : deux décimales | `DashboardPage.test.tsx` | tableau de bord du trader : « +0,55 % depuis l'ouverture » |
| AUD-33 frais à 2, 4, 5 décimales | cc5b959d : décimales de la devise, arrondi au pair | `TransactionsPage.test.tsx` (détail exact gardé) | historique : 10,13 · 2,36 · 4,71 · 3,86 USD… |
| AUD-17 Dali en pictogramme seul | 679eee3e : « Dali » dès 64 rem de barre | `dali.spec.ts` (largeur du bouton à 1 440 px) | 1 440 px : bouton de 75 px, « Dali » visible |
| AUD-32 action en vert | 2ee4e435 : bleu de l'action principale ; fil d'Ariane gardé (ADR-105 D2) | `StressTestingPage.test.tsx` | couleur de fond `accent` relevée |
| AUD-36 titres sautés | 68b432b3 : `h2` de zone avant les `h3` | `StatisticsPage.test.tsx` (ordre des titres) | Lighthouse `/admin/statistics` : **accessibilité 100**, performance médiane 92 |
| AUD-27 débordement à 320 px | 2bbf5895 : le fuseau se coupe | `places.spec.ts` | `/markets/places` : 8 → **0 px** à 320 px |
| AUD-34 pas de `robots.txt` | 2bbf5895 : fichier réel | `public-links.spec.ts` | Lighthouse : **SEO 100** (avant 91-92), bonnes pratiques 100 (accueil, places, Sources) |
| AUD-38 nom accessible | cdafa3c5 : texte visible puis nom du portefeuille | `PortfoliosPage.test.tsx` | axe sur `/portfolios` : 0 `label-content-name-mismatch` |
| AUD-18 intervalle à 69 % annoncé à 80 % | 504744b2 : la couverture mesurée d'abord | `TrendPredictionCard.test.tsx`, `trend-prediction.spec.ts` | fiche KO : « Intervalle mesuré à 69 % (80 % visés) » |
| Saisie de `/dali` sous le pli | 679eee3e : hauteur calculée, plancher 24 rem | `dali.spec.ts` (champ atteignable) | champ en bas à 867 px sur 900 (1 440) et 726 px sur 844 (390), rien ne le couvre |

- **Non fait.** AUD-18 : pas de calibration adaptative (nouvel entraînement de tous les modèles) ; le score des actifs, sans couverture mesurée, dit « visé ». AUD-34 : le repli de toute adresse vers l'application n'est pas restreint route par route. AUD-22 : découpage des fichiers longs à leur prochaine modification. Historique de Dali du trader (212 conversations de mesure) : non vidé, une suppression demande l'accord écrit (règle d'or 10).
- **Constat noté, hors lot.** axe (règle « best-practice » `region`, hors WCAG) relève un élément du cadre de l'application hors repère, sur toutes les pages ; Lighthouse ne le compte pas.

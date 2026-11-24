# Rapport EXT-240 — Corriger ce que l'audit EXT-238 a trouvé (lots 0, 1, 2 et 4)

- **Demande :** [`docs/demandes/2026-11-24-ext240.md`](../demandes/2026-11-24-ext240.md) · **Décisions :** [ADR-107](../decisions/ADR-107-corrections-audit-ext238.md) · **Audit de départ :** [`docs/audit/ext238/`](../audit/ext238/) (PR #95, fusionnée le 24/11/2026).
- **Livraison :** une PR par lot, fusionnée une par une, chacune mise en ligne et vérifiée sur la plateforme réelle (ADR-032, sans CI) : `fix/ext240-lot0-provenance`, `fix/ext240-lot0-secrets`, `fix/ext240-lot1-donnees-marche`, `fix/ext240-lot2-qualite`, `fix/ext240-lot4-demonstration`.
- **Lecture :** « vérifié » = mesuré ou observé sur la plateforme réelle ou par un test qui passe ; « non vérifié » est dit chaque fois. Chaque anomalie : avant, correction, test, preuve.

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

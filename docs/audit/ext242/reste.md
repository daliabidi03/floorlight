# Ce qui restait à stabiliser (EXT-242, partie A)

Registre des 24 anomalies relevées le 26/11/2026 par une visite de l'application connectée en
administrateur (avant EXT-241, hors de sa demande), et des points restés ouverts ou « à éviter de
montrer » d'EXT-241 ([`docs/rapport/rapport-ext241.md`](../../rapport/rapport-ext241.md) § 6,
[`docs/audit/ext241/visite.md`](../ext241/visite.md)). Demande :
[`docs/demandes/2026-11-26-ext242.md`](../../demandes/2026-11-26-ext242.md). Décisions : ADR-109.

Chaque point a d'abord été vérifié sur `main` `224b1140` (après la PR #110) : dans la base de la
plateforme en ligne, dans le code, ou à l'écran. Format de [`visite.md`](../ext241/visite.md).

Priorités : **P0** faux ou dangereux pour la démonstration · **P1** un jury le relève à coup sûr ·
**P2** visible, abîme la confiance · **P3** finition.
Statuts : **Confirmé** (reproduit) · **Non reproduit** · **Conforme** (déjà juste, avec le commit) ·
**Corrigé (commit, preuve)** · **Ouvert** (raison donnée).

## Registre

| ID | Page · rôle · largeur | Ce qu'on voit | Ce qu'on devrait voir | Preuve | P | Statut |
|---|---|---|---|---|---|---|
| R-01 | `/admin/ai-data`, `/strategies`, `/markets/AAPL` · admin, trader · toutes | historique réel arrêté au 03/11/2026 ; « récupéré le 04/11/2026 14:07 » | l'historique à jour, un retard signalé | base : série historique Yahoo jusqu'au 03/11 sur 969 instruments, série du fil jusqu'au 26/11 ; aucun travail ne prolongeait l'historique importé à la main | P0 | Corrigé (`6257baa4`, `test_history_extension_integration.py`, supervision « Historique réel ») |
| R-02 | fiches (graphique) · tous · toutes | « Yahoo Finance et Banque centrale de Tunisie (mode Réel différé) » sous Apple (V-46) | la source de cet instrument et la date de sa dernière séance | les bougies du fil portent la source du mode entier | P1 | Corrigé (`fdce5d76`, `test_chart_sources.py`, `test_real_delayed_integration.py`) |
| R-03 | `/markets/SPX`, listes, graphique · tous · toutes | « 7 173,00 USD » pour un indice (V-34) | des points | `InstrumentQuoteCard`, `InstrumentList`… ajoutent la devise de la place | P1 | Corrigé (`b601ab78`, `InstrumentPage.test.tsx` « 18 703,05 pts ») |
| R-04 | `/dashboard`, `/admin/statistics`, `/academy/learners` · admin, formateur · 1 440 | « 236 aujourd'hui · 1 787 sur 7 jours », 5 et 46, « Actifs 1 » ; « 1 869 nouveaux comptes » | un seul chiffre, démonstration et essais exclus par défaut | trois populations (l'API compte tout par défaut), deux règles (journal, formation) ; les comptes « (démo) » passaient pour réels | P0 | Corrigé (`2e66ba87`, `f0221a81`, `AdminDashboardReadingsIntegrationTest`, `ClassroomOverviewIntegrationTest`) |
| R-05 | `/my-analyses`, `/admin/results`, journal d'audit · admin · toutes | 149 stress tests « Hausse des taux » de l'administrateur, scénarios « Partagé 1795691365425 », seuil « réglé le 26/11/2026 12:09 » | des données de démonstration propres | base : 149 stress tests, la règle du nettoyage gardait tout « Hausse des taux » d'un compte de démonstration ; seuil réglé par stress-admin.spec | P0 | Corrigé (`1ae40a38`, `6bb333cf`, `test_clean_test_data.py`) ; nettoyage ponctuel après la mise en ligne |
| R-06 | `/admin/ai-models` · admin · toutes | 136 versions du « Score des actifs », 14 pages, presque toutes identiques | une version par entraînement différent ; l'active et 3 anciennes | base : 136 versions, 40 jeux de mesures distincts, 23 périodes | P1 | Corrigé (`1090aa50`, `1ae40a38`, `test_asset_score_integration.py`) |
| R-07 | `/academy/learners`, `/admin/players` · formateur, admin · toutes | 200 « Démo Actif 003 »… affichent « Rien encore » | un nom qui ne se lit pas comme un statut | `DemoProfile.ACTIVE` « Actif » | P2 | Corrigé (`2e66ba87`, V101, `DemoClientPlanTest`) |
| R-08 | `/profile` · comptes de démonstration · toutes | 978 sessions ouvertes sur l'administrateur, 746 sur le trader (V-30) | une liste courte | base : sessions ouvertes par les séries, jamais fermées | P1 | Corrigé (`1ae40a38`, `f0221a81`, `test_clean_test_data.py`) ; nettoyage ponctuel après la mise en ligne |
| R-09 | `/arena` · trader, formateur · toutes | « Concours de la promotion » finit le 28/11 ; « Concours de démonstration » sans inscrit ; « 06:27 → 06:32 » | un concours en cours avec des inscrits le jour de la soutenance, heures rondes | base : 2 concours, 0 et 5 inscrits | P1 | Corrigé (`7b2807ef`, `test_seed_story.py`, `test_demo_check.py`) |
| R-10 | `/admin/users` (détail) · admin · toutes | 2FA « inactive » | « Désactivée » | `UserDetail.tsx` | P2 | Corrigé (`b48b4d66`, `UsersPage.test.tsx`) |
| R-11 | `/admin/audit-log` · admin · toutes | codes bruts (`STRESS_THRESHOLD`…), UUID entiers, « red : 0.1 · orange : 0.12 », « Trader (démo) (Trader) » | libellés français, identifiants courts avec « Copier », « rouge 10 % · orange 12 % » | écran | P1 | Corrigé (`b48b4d66`, `AuditLogPage.test.tsx`, `audit-details.test.ts`) |
| R-12 | tableau de bord, profil, utilisateurs, aperçu par rôle · tous | « Trader », « Apprenant », « Client » ; « Analyste », « Analyste de risque » ; « Analyse (démo) » (V-42) | un seul nom par rôle | libellés des rôles | P2 | Corrigé (`b48b4d66`, V103, `UserListExportIntegrationTest`) ; « Trader (démo) » garde son nom (ADR-109 D9) |
| R-13 | menu et titres · admin · toutes | « Statistiques », « Supervision », « Actuariat », « Données IA », « Utilisateurs & rôles » | le titre reprend le mot du menu | `navigation.ts` | P2 | Corrigé (`df33ef93`, `routes.test.tsx`, `roles.spec.ts`) |
| R-14 | `/actuarial`, `/stress-testing/published` · analyste · toutes | pas de surtitre « Risk & Quant Lab » ; un fil d'Ariane seul | un seul en-tête | écran | P3 | Corrigé (`AppPageHeader`, PR #113 : rubrique « Risk & Quant Lab » sur l'Actuariat, capture `captures/apres/1366/analyste-actuarial.webp`) ; le fil d'Ariane des tests publiés est gardé (ADR-107 AUD-32, ADR-109 D15) |
| R-15 | `/markets` · tous · 1 440 | « délai non publié » (New York) et « sans délai chez Yahoo » (Nasdaq) ; « D » brut pour Datadog | une seule formulation juste ; le même repli de logo | `quote-freshness.ts`, logos | P2 | Corrigé (`324f44aa`, `quote-freshness.test.ts`, `monogram.test.ts`) |
| R-16 | `/portfolios` · trader · 1 440 | « dès l'ouverture » répété de 1 semaine à 5 ans | une ligne « Depuis l'ouverture » | `PerformanceCard.tsx` | P2 | Corrigé (`a0d9530c`, `performance-curve.test.ts`, `PerformanceCard.test.tsx`) |
| R-17 | `/my-analyses` · admin · 1 440 | « Origine : Manuelle : Lancée et réglée par vous » en double ; « Les 20 plus récentes des 52 » contre « Page 1 sur 6 » | une seule origine ; un compte cohérent | écran | P2 | Corrigé (`a0d9530c`, `MyAnalysesPage.test.tsx`, `DetailedExport.test.tsx`) |
| R-18 | `/admin/statistics` · admin · 1 440 | « 1 exécutions » | « 1 exécution » | écran | P3 | Corrigé (`a0d9530c`) |
| R-19 | `/stress-testing` · analyste · 1 440 | « Résilience 15 / 100 » à côté de « Résiste » en vert (V-47) ; « -3,8 pts100 % » | une phrase qui relie les deux ; un espace | écran | P1 | Corrigé (`a0d9530c`, `verdict.test.ts`, `KeyDrivers.test.tsx`) ; pastille gardée neutre (ADR-100 D1) |
| R-20 | `/admin/simulation-settings` · admin · toutes | « dernière réponse à 26/11/2026 12:36 » | « le 26/11/2026 à 12:36 » | `CurrentModeSummary.tsx` | P3 | Corrigé (`a0d9530c`, `SimulationSettingsPage.test.tsx`) |
| R-21 | `/admin/market-scenarios` · admin · toutes | `crise-2008` sous chaque nom ; « Archiver » seul sans raison | pas d'identifiant ; la raison dite | écran | P2 | Corrigé (`a0d9530c`, `MarketScenariosPage.test.tsx`) |
| R-22 | `/admin/supervision` · admin · toutes | « Version 0.1.0 » partout ; SQL des requêtes lentes déplié | la vraie version ; « Voir la requête » | écran | P2 | Corrigé (`07cc76a1`, `service-version.test.ts`, `query-headline.test.ts`, `SupervisionPage.test.tsx`) |
| R-23 | `/markets/:symbole` · trader · toutes | « Activité » répète « Secteur » ; « Prix de départ … au 27/10/2026 » dans la fiche | une seule ligne ; le prix de départ dans « Données et provenance » | `InstrumentTermsCard.tsx` | P2 | Corrigé (`324f44aa`, `InstrumentPage.test.tsx`) |
| R-24 | `/structuring` · trader · toutes | « Valeurs défensives » n'a que 2 lignes | 5 à 8 lignes réelles | données de démonstration | P3 | Corrigé (`a15c9b24`, `test_seed_story.py`) ; publié par `task seed` après la mise en ligne |
| R-25 | `/markets/UST-2031` · trader · toutes | prix « Calculé », provenance « Source réelle, délai non publié » (V-39) | la provenance du prix calculé | `ProvenanceBand.tsx` | P2 | Corrigé (`324f44aa`, `quote-provenance.test.ts`) |
| R-26 | `/admin/statistics` · admin | statistiques sur tous les comptes (V-26) | les clients réels | — | — | Conforme (`b1000b1d`, PR #107) |
| R-27 | `/strategies` · trader | « 10000 de capital » (V-36) | « 10 000 » | — | — | Conforme (`9cc7fa48`, PR #107) |
| R-28 | `/stress-testing` · analyste | « À retenir » coupé (V-28) | une phrase entière | — | — | Conforme (`01e0e410`, PR #107) |
| R-29 | `/admin/statistics` · admin · toutes | « 34 clients réels actifs sur 7 jours, 79 sur 30 jours » pour « 0 ordre » (jury, deuxième notation) | 0 : la base n'a aucun client réel | base : 79 « Compte supprimé » du parcours de sécurité d'avant V100 (rejeu d'un jeton, suppression par « Admin (démo) ») | P0 | Corrigé (PR #117, V104, `SecurityJourneyAccountsIntegrationTest`, ADR-109 D20) |
| R-30 | `/admin/statistics` · admin · toutes | jours clos arrêtés au 27/11 le 28/11 au matin (preuve de la PR #117) | la veille rangée dans les minutes qui suivent minuit UTC | code : le rendez-vous de 00:10 UTC est manqué quand la machine dort ; l'ordonnanceur compte en temps éveillé | P1 | Corrigé (PR #117, `3ac5c5b4`, `DailyStatisticsRefreshTest`, ADR-109 D22) |
| R-31 | `/admin/audit-log` · admin · 390 et 320 px | la page défile de côté de 103 px (390) et 173 px (320) : audit du site de la preuve finale, 28/11 | aucun défilement horizontal | `AdminTable.tsx` : le texte pour lecteurs d'écran de « Copier » (`ShortIdentifier`, en absolu) sortait de la zone qui défile, non positionnée | P2 | Corrigé (PR #118, `151d2d77`, `responsive.spec.ts` avec un journal simulé non vide) |

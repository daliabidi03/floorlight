# 07 — Registre des anomalies

Audit EXT-238 · commit `732163e6` · 24/11/2026. Registre dédupliqué : une ligne par cause, les symptômes
d'une même cause sont regroupés. Statuts : Confirmé (preuve reproductible), Suspecté, Non vérifiable.

**38 anomalies** : P0 1 · P1 2 · P2 10 · P3 25 — Confirmées 35, Suspectées 3.

## Vue d'ensemble

| ID | Priorité | Catégorie | Module | Titre | Statut |
|---|---|---|---|---|---|
| AUD-01 | P0 | DATA | Trading, Portefeuilles, Moteur de marché | Des exécutions faites à des prix de rejeu ou de simulation sont comptées dans des portefeuilles « Réel différé » | Corrigé (19110964, 0ad72077 ; preuve : `ExecutionProvenanceIntegrationTest`, parcours réel `simulation-settings.spec.ts`, `task demo:examples:replace` le 24/11, rapport EXT-240 § 1) |
| AUD-02 | P1 | SECURITY | Déploiement, Identité | Huit secrets en service gardent la valeur d'exemple publiée dans le dépôt, et l'interface est publiée sur toutes les interfaces réseau | Corrigé (fix/ext240-lot0-secrets ; preuve : 0 valeur d'exemple dans `.env`, `docker ps` sans 0.0.0.0, anciens mots de passe refusés, tunnel 200, série réelle 311/0, rapport EXT-240 § 2) |
| AUD-03 | P1 | DATA | Moteur de marché, Marchés | Les volumes des bougies « Réel différé » sont gonflés, et le volume relatif affiché sur Marchés est faux | Corrigé (dba39439 ; preuve : médianes réelles dans ±50 % de l'historique Yahoo, volume relatif médian 1,07 à 1,12, rapprochement chaque soir ; reste : séance du 24/11 en Asie jusqu'à la barre complète de Yahoo, bougies intrajournalières du 03/11 au 24/11 ; rapport EXT-240 § 3) |
| AUD-04 | P2 | DATA | Trading, Historique | La provenance du prix d'une exécution n'est pas exposée, et elle est vide pour 82 % des exécutions | Corrigé (19110964, 0ad72077 ; preuve : `GET /api/v1/executions` rend `priceSource`, `priceMode`, `priceQuotedAt`, coûts ; colonne « Source du prix » ; rapport EXT-240 § 1) |
| AUD-05 | P2 | DATA | Moteur de marché (obligations), Risque | Les bougies de l'obligation sont datées le dimanche ; la fenêtre de risque perd les dernières séances | Corrigé (dba39439 ; preuve : 0 bougie d'obligation le week-end, 462 prix recalculés, fenêtre de risque au 23/11 ; rapport EXT-240 § 3) |
| AUD-06 | P2 | TECH DEBT | Qualité (risk-lab) | `task typecheck` est rouge sur main depuis le 20/11 | Corrigé (deb1dd4f ; preuve : `task typecheck` vert le 24/11, rapport EXT-240 § 1) |
| AUD-07 | P2 | TECH DEBT | Processus (CI) | Vingt PR (#75 à #94) fusionnées sans CI, avec une vérification locale incomplète | Ouvert (les minutes de GitHub Actions sont toujours épuisées : une exécution échoue en 3 s ; vérification locale ADR-032 notée au journal pour chaque fusion d'EXT-240 ; rejouer la CI sur main et les PR #75 à #101 dès leur retour) |
| AUD-08 | P2 | TECH DEBT | Dali (assistant) | L'évaluation de Dali est exactement à son seuil sur trois jeux de questions | Corrigé (c375baca ; preuve : principal 101/101, contrôle 30/30, inédit-2 26/30, inédit-3 18/20, seuils inchangés ; reste : inédit 15/15 et rôles 100 % ne peuvent pas avoir deux questions de marge sans baisser leur seuil ; rapport EXT-240 § 4) |
| AUD-09 | P2 | DATA | Glossaire (pédagogie) | 129 fiches du glossaire sur 266 n'ont ni méthode, ni données, ni source, ni norme | Corrigé (03fc691b ; preuve : V98 appliquée, 0 fiche incomplète sur 266, bulles SHAP et LIME rendues ; rapport EXT-240 § 4) |
| AUD-10 | P2 | WORKFLOW | Données de démonstration | Les comptes de démonstration montrent des pages vides ou des données d'essai à la place d'un parcours de démonstration | Corrigé (1c673d5e ; preuve : données de démonstration créées par l'interface et gardées par la série suivante ; historique de Dali du trader non vidé, faute d'accord écrit ; rapport EXT-240 § 5) |
| AUD-11 | P2 | PERFORMANCE | Gateway, Marchés | Les logos des instruments passent par le quota par adresse IP du gateway | Ouvert (lot 3, performance : non commencé, la Formation, EXT-239, passe avant ; le budget de requêtes et l'absence de 429 restent vérifiés à chaque série) |
| AUD-21 | P2 | PERFORMANCE | Portefeuilles (performance), IA (signaux) | La performance d'un portefeuille et les signaux de l'IA dépassent le délai du gateway sous charge (504) | Ouvert (lot 3, performance : non commencé ; aucune réponse 504 dans les quatre séries réelles d'EXT-240, toutes vertes) |
| AUD-28 | P2 | DATA | Administration (statistiques) | Les statistiques d'usage comptent les comptes de test des parcours automatiques comme des « clients réels » | Corrigé (9c7d7b1a ; preuve : « Clients réels » 14 / 53 / 84 actifs au lieu de 122 / 1 365 / 3 232 ; population TEST à part ; 78 comptes supprimés par un administrateur restent comptés, sans preuve ; rapport EXT-240 § 5) |
| AUD-12 | P3 | PERFORMANCE | Interface | Lighthouse téléphone sous l'objectif de 95 sur quatre pages de l'application (au-dessus du seuil de 90) | Ouvert (lot 3, performance : non commencé ; les pages mesurées restent au-dessus du seuil de 90) |
| AUD-13 | P3 | PERFORMANCE | Tableau de bord | Le tableau de bord du trader est à 14 requêtes au premier écran pour un budget de 15 | Ouvert (lot 3, performance : non commencé ; avec trois instruments suivis, le tableau de bord du trader est à 15 requêtes au premier écran, à la limite du budget) |
| AUD-14 | P3 | SECURITY | core-api (sécurité) | La validation des champs passe avant le contrôle de permission (400 au lieu de 403) | Corrigé (e99f17ba ; preuve : trader POST /admin/announcements {} → 403 sans nom de champ ; matrice des rôles exige 403 ; rapport EXT-240 § 4) |
| AUD-15 | P3 | SECURITY | Déploiement | HSTS désactivé et APP_ENV=development en service | Ouvert (HSTS et APP_ENV=production relèvent d'un déploiement hors du poste de développement ; aucun tel déploiement dans EXT-240) |
| AUD-16 | P3 | DATA | Moteur de marché (API) | Des montants sont sérialisés en notation scientifique | Corrigé (88930359 ; preuve : `test_decimals.py`, 0 valeur en « E » sur 9 réponses ; rapport EXT-240 § 3) |
| AUD-17 | P3 | UX | En-tête | « Demander à Dali » n'est qu'un pictogramme sous ≈ 1 650 px de large | Corrigé (679eee3e ; preuve : à 1 440 px, « Dali » visible ; rapport EXT-240 § 5) |
| AUD-18 | P3 | DATA | IA (prédiction) | L'intervalle de prédiction annoncé à 80 % ne couvre que 69 % des cas en test | Corrigé en partie (504744b2 ; l'intervalle est nommé par sa couverture mesurée, « 69 % (80 % visés) » ; pas de calibration, qui demanderait un nouvel entraînement ; rapport EXT-240 § 5) |
| AUD-19 | P3 | TECH DEBT | Backtest (documentation) | La convention d'annualisation du backtest n'est pas écrite dans sa fiche | Corrigé (fiche F-STR-02 : convention du code écrite ; rapport EXT-240 § 4) |
| AUD-20 | P3 | BUG | Historique (API) | L'export CSV d'un portefeuille qui n'est pas le sien répond 200 avec un fichier vide | Corrigé (37605c72 ; preuve : export du portefeuille d'un autre compte → 404 PORTFOLIO_NOT_FOUND ; rapport EXT-240 § 4) |
| AUD-22 | P3 | TECH DEBT | Interface (code) | Petite dette de lisibilité : constante dupliquée et composants de plus de 450 lignes | Corrigé en partie (05429c24 : une seule définition de TRADING_DAYS_PER_YEAR ; découpage des fichiers longs à leur prochaine modification, comme le prévoit la feuille de route) |
| AUD-23 | P3 | DATA | Portefeuilles (performance) | Le rendement 1 jour de l'indice vaut 0,00 % tant que New York n'a pas coté | Corrigé (4b9c8cdc ; preuve : « pas encore de cours », tests ; rapport EXT-240 § 3) |
| AUD-24 | P3 | DATA | Marchés (provenance) | « Temps réel » est écrit quand Yahoo publie un délai de 0 minute, alors que Floorlight interroge le fournisseur par intervalles | Corrigé (4b9c8cdc ; preuve : « sans délai chez Yahoo », tests ; rapport EXT-240 § 3) |
| AUD-25 | P3 | UX | Dali | Les questions posées à Dali partent chez un fournisseur de modèle externe sans que l'écran le dise | Corrigé (07a61ef4 ; preuve : suggestions → writer Groq, phrase et lien avant la première question ; rapport EXT-240 § 4) |
| AUD-26 | P3 | TECH DEBT | Outillage de test | `task audit:site` ne peut pas aboutir : il ne charge pas `.env` et contrôle un thème que personne ne voit | Corrigé (686bf2cd ; preuve : task audit:site va au bout en 15,7 min, thème réel seulement ; restent deux vrais constats, AUD-27 et AUD-38, corrigés au lot 4 ; rapport EXT-240 § 4) |
| AUD-27 | P3 | UX | Marchés (places) | La liste des places déborde de 8 px à 320 px de large | Corrigé (2bbf5895 ; preuve : 0 px de débordement à 320 px sur /markets/places ; rapport EXT-240 § 5) |
| AUD-29 | P3 | DATA | Données de marché (sources officielles) | Trois sources officielles (BCE, BRI, OCDE) ne sont plus réimportées depuis le 04/11 | Ouvert (reporté : demande un nouveau téléchargement planifié de trois jeux ; les indicateurs restent datés par leur période et le tableau de bord le signale) |
| AUD-30 | P3 | UX | Tableau de bord | Deux précisions différentes pour la même variation sur le même écran (« 0,0 % » et « +0,03 % ») | Corrigé (fc913e00 ; preuve : « +0,55 % depuis l'ouverture », deux décimales partout ; rapport EXT-240 § 5) |
| AUD-31 | P3 | UX | Trader | À 1 440 × 900, le feu de risque du ticket est caché sous le bouton d'achat | Corrigé (3271175f ; preuve : à 1 440 × 900, feu de risque au-dessus du pied fixe, 812 px contre 830 px ; rapport EXT-240 § 5) |
| AUD-32 | P3 | UX | Interface (cohérence) | Petites incohérences du langage visuel : action en vert, fil d'Ariane différent | Corrigé (2ee4e435 ; preuve : « Lancer le test » en bleu ; fil d'Ariane des pages filles gardé selon ADR-105 D2 ; rapport EXT-240 § 5) |
| AUD-33 | P3 | UX | Historique | La colonne « Frais » de l'historique mélange 2, 4 et 5 décimales | Corrigé (cc5b959d ; preuve : colonne Frais aux décimales de la devise, détail exact gardé ; rapport EXT-240 § 5) |
| AUD-34 | P3 | TECH DEBT | Nginx (web) | `/robots.txt` n'existe pas : Nginx renvoie la page de l'application avec un code 200 | Corrigé (2bbf5895 ; preuve : robots.txt réel, Lighthouse SEO 100 ; repli vers l'application non restreint, écrit ; rapport EXT-240 § 5) |
| AUD-35 | P3 | SECURITY | Interface (CSP) | Chrome signale des problèmes de politique de sécurité du contenu sur 7 pages | Corrigé (commit « aucune violation de CSP » de la PR du lot 2 ; preuve : relevé securitypolicyviolation sur les sept pages après la mise en ligne : 0 violation, avant : 1 par page ; rapport EXT-240 § 4) |
| AUD-36 | P3 | UX | Administration (statistiques) | Ordre des titres sauté sur « Usage de la plateforme » (accessibilité 99) | Corrigé (68b432b3 ; preuve : Lighthouse accessibilité 100 sur /admin/statistics ; rapport EXT-240 § 5) |
| AUD-37 | P3 | TECH DEBT | Outillage de test (parcours réels) | Le parcours « mot de passe oublié » lit le mauvais e-mail quand le bon arrive une seconde trop tard | Corrigé (686bf2cd ; preuve : le parcours « mot de passe oublié » vert trois fois de suite sur la plateforme réelle ; rapport EXT-240 § 4) |
| AUD-38 | P3 | UX | Portefeuilles | Le bouton « Affiché » d'un portefeuille s'appelle « Afficher … » pour les aides techniques (WCAG 2.5.3) | Corrigé (cdafa3c5 ; preuve : axe, 0 label-content-name-mismatch sur /portfolios ; rapport EXT-240 § 5) |

## Fiches

### AUD-01 — Des exécutions faites à des prix de rejeu ou de simulation sont comptées dans des portefeuilles « Réel différé » (P0)

- **Module** : Trading, Portefeuilles, Moteur de marché
- **Route** : /portfolios/:portfolioId, /transactions, /dashboard (et /admin/simulation-settings)
- **Catégorie** : DATA
- **Statut** : Corrigé (19110964, 0ad72077 ; preuve : `ExecutionProvenanceIntegrationTest`, parcours réel `simulation-settings.spec.ts`, `task demo:examples:replace` le 24/11, rapport EXT-240 § 1) (audit : Confirmé)
- **Comportement observé** : Le 08/11 entre 19:41:43 et 19:41:52 UTC, un parcours de test administrateur a basculé le mode global du moteur Réel différé → Rejeu historique → Simulé → Réel différé. Les ordres en attente des six portefeuilles d'exemple se sont exécutés aux prix du rejeu (prix de référence 221,55 et 208,69 = clôtures d'AAPL et de JPM du 03/07/2024 dans l'historique servi par l'API) : AAPL vendu 221,49 USD (acheté 342,46 83 minutes plus tôt ; 349,08 le 24/11), JPM acheté 208,75 USD (316,66 le 24/11). Le portefeuille du trader affiche −1 823,01 USD de P&L réalisé sur AAPL et +51,5 % latent sur JPM, sous l'étiquette « Réel différé ». Les transactions portent `exchangeRateSource: REAL_DELAYED`. Sur tout l'historique, 145 exécutions encore en base ont eu lieu hors du mode réel (18 en rejeu, 127 en simulé) : 12 sur les six comptes de démonstration nommés, 115 sur les clients synthétiques, 18 sur des comptes de test supprimés ; toutes sans source.
- **Comportement attendu** : Une exécution garde la source et le mode de son prix ; un portefeuille réel-différé n'est pas exécuté aux prix d'un rejeu, ou il est marqué « mixte » ; les parcours qui changent le mode n'affectent pas les comptes de démonstration.
- **Étapes pour reproduire** : 1. GET /api/v1/portfolios/6aeea4e3-1ace-4d8c-be38-57cab0d4e240/transactions (compte trader) : lignes du 08/11 19:41:47 et 19:41:48. 2. GET …/positions?status=CLOSED : AAPL realizedPnl −1823.01. 3. SELECT occurred_at, details FROM core.audit_logs WHERE action='SIMULATION_SETTINGS_CHANGED' AND occurred_at BETWEEN '2026-11-08 19:41Z' AND '2026-11-08 19:43Z'. 4. SELECT price_source FROM core.executions WHERE portfolio_id='6aeea4e3-…' : vide.
- **Impact utilisateur** : Chiffres de performance faux au regard de leur provenance affichée, sur les comptes montrés au jury ; viole la règle d'or 19. Tout utilisateur ayant un ordre en attente est exposé à chaque changement de mode par un administrateur.
- **Preuve technique** : 03 § 1 ; requêtes et réponses dans 09 § 3 ; mode-exec2.txt (croisement de 547 changements de mode et 8 527 exécutions) ; parcours e2e/simulation-settings.spec.ts:110 « l'administrateur rejoue l'historique, passe en Simulé puis en Réel différé ».
- **Fichiers concernés** : core-api trading/application/PendingOrders.java, ProtectionTrigger.java ; trading/api/ExecutionHistoryController.java ; market-engine app/services/real_delayed_feed.py (mode) ; apps/web/e2e/simulation-settings.spec.ts
- **Recommandation** : Exposer price_source et le mode par exécution (API + écran Historique) ; suspendre les ordres en attente et protections des portefeuilles réels pendant un rejeu/simulé ou marquer le portefeuille ; isoler les parcours qui changent le mode (comptes sans ordre en attente ou pile dédiée) ; recréer les portefeuilles d'exemple après autorisation.
- **Dépendances** : AUD-04 (exposer la source) ; décision produit sur le comportement des ordres pendant un rejeu.

### AUD-02 — Huit secrets en service gardent la valeur d'exemple publiée dans le dépôt, et l'interface est publiée sur toutes les interfaces réseau (P1)

- **Module** : Déploiement, Identité
- **Route** : toutes (connexion)
- **Catégorie** : SECURITY
- **Statut** : Corrigé (fix/ext240-lot0-secrets ; preuve : 0 valeur d'exemple dans `.env`, `docker ps` sans 0.0.0.0, anciens mots de passe refusés, tunnel 200, série réelle 311/0, rapport EXT-240 § 2) (audit : Confirmé)
- **Comportement observé** : Comparaison .env / .env.example sans affichage : POSTGRES_SUPERUSER_PASSWORD, CORE/MARKET/AI/RISKLAB_DB_PASSWORD, REDIS_PASSWORD, GRAFANA_ADMIN_PASSWORD et DEMO_ACCOUNTS_PASSWORD sont identiques à la valeur d'exemple. Le conteneur web écoute sur 0.0.0.0:5173 et 0.0.0.0:5443.
- **Comportement attendu** : Des secrets propres à la machine ; un mot de passe de démonstration non publié ; l'interface liée à 127.0.0.1 sauf démonstration en réseau voulue.
- **Étapes pour reproduire** : 1. docker ps → web 0.0.0.0:5443. 2. Comparer les valeurs des deux fichiers par un script qui n'affiche que les noms. 3. Depuis une autre machine du réseau, ouvrir https://<ip-du-mac>:5443 et se connecter avec le compte de démonstration administrateur (non fait pendant l'audit).
- **Impact utilisateur** : Pendant la soutenance (Wi-Fi partagé), quiconque connaît le mot de passe d'exemple peut se connecter en administrateur. Base, Redis et Grafana restent inaccessibles de l'extérieur (non publiés ou liés à 127.0.0.1).
- **Preuve technique** : 06 § 3 ; docker-compose.yml l. 475-477 ; docker ps du 24/11 08:35.
- **Fichiers concernés** : .env (local), .env.example, docker-compose.yml
- **Recommandation** : Générer des secrets locaux (task env:cles ou équivalent), changer DEMO_ACCOUNTS_PASSWORD, publier web sur 127.0.0.1 par défaut (WEB_BIND), documenter le mode « démonstration en réseau ».
- **Dépendances** : aucune

### AUD-03 — Les volumes des bougies « Réel différé » sont gonflés, et le volume relatif affiché sur Marchés est faux (P1)

- **Module** : Moteur de marché, Marchés
- **Route** : /markets, /markets/:symbol
- **Catégorie** : DATA
- **Statut** : Corrigé (dba39439 ; preuve : médianes réelles dans ±50 % de l'historique Yahoo, volume relatif médian 1,07 à 1,12, rapprochement chaque soir ; reste : séance du 24/11 en Asie jusqu'à la barre complète de Yahoo, bougies intrajournalières du 03/11 au 24/11 ; rapport EXT-240 § 3) (audit : Confirmé (symptôme) ; cause Suspectée)
- **Comportement observé** : Médiane du volume journalier, historique Yahoo puis bougies réelles depuis le 03/11 : KO 15,3 M → 132 M (×8,6), XOM ×8, MC ×3,9, JPM ×2, S&P 500 ×1,9 (451 Md le 13/11) ; KO le 20/11 : 1,63 Md. Sur Marchés, les plus fortes variations montrent des volumes relatifs de 10 à 19 (CRWD 19,2 ; NFLX 17,7 ; NVDA 10,8). Sur la fiche de KO, la bande de cotation affiche « Volume de la séance 29 988 173 » pour le 23/11, quand la bougie du même jour en compte 490 466 774 : deux volumes contradictoires sur la même page.
- **Comportement attendu** : Le volume d'une séance réelle est celui publié par le fournisseur (cumul de la séance), sans double comptage ; le volume relatif reste proche de 1 en activité habituelle.
- **Étapes pour reproduire** : 1. GET /api/v1/market/instruments/KO/candles?timeframe=D1&limit=400 : comparer les volumes `YAHOO_FINANCE` et `REAL_DELAYED`. 2. GET /api/v1/market/overview/movers : champ relativeVolume.
- **Impact utilisateur** : Graphiques de volume et signal « activité inhabituelle » faux sur les pages les plus vues ; un élève apprend une fausse lecture du volume.
- **Preuve technique** : 03 § 2 ; candles_*.json (09 § 3). Cause probable : real_delayed_feed.py:385 calcule l'écart du volume cumulé, mais YahooSparkProvider renvoie un volume 0 (market_data_provider.py:176) entre deux lectures YahooChartProvider (volume cumulé, l. 120) : chaque alternance rajoute tout le volume du jour.
- **Fichiers concernés** : services/market-engine/app/services/real_delayed_feed.py, app/services/market_data_provider.py, app/domain/candles.py, app/domain/market_overview.py
- **Recommandation** : Ignorer les lectures sans volume dans le calcul de l'écart ; test qui alterne Spark et Chart ; recalculer les bougies réelles depuis le 03/11 (correction de données, autorisation requise) ; d'ici là, ne pas afficher le volume relatif des séances réelles.
- **Dépendances** : aucune

### AUD-04 — La provenance du prix d'une exécution n'est pas exposée, et elle est vide pour 82 % des exécutions (P2)

- **Module** : Trading, Historique
- **Route** : /transactions, /portfolios/:portfolioId
- **Catégorie** : DATA
- **Statut** : Corrigé (19110964, 0ad72077 ; preuve : `GET /api/v1/executions` rend `priceSource`, `priceMode`, `priceQuotedAt`, coûts ; colonne « Source du prix » ; rapport EXT-240 § 1) (audit : Confirmé)
- **Comportement observé** : core.executions a price_source, reference_price, spread_cost, impact_cost, model_version (V94, 18/11) ; 6 968 exécutions sur 8 527 ont price_source vide. GET /api/v1/executions rend prix, montant et commission seulement.
- **Comportement attendu** : Chaque exécution affiche la source et l'heure de son prix, le prix de référence et le détail des coûts (règle d'or 19, ADR-034).
- **Étapes pour reproduire** : GET /api/v1/executions?size=100 (trader) : aucun champ de source ; SELECT price_source, count(*) FROM core.executions GROUP BY 1.
- **Impact utilisateur** : Impossible de prouver, depuis l'écran, qu'une exécution a eu lieu sur un prix réel ; c'est ce qui a caché AUD-01.
- **Preuve technique** : 03 § 1 et § 2 ; executions.json.
- **Fichiers concernés** : core-api trading/api/ExecutionHistoryController.java, ExecutionContracts ; apps/web features/transactions
- **Recommandation** : Ajouter priceSource, referencePrice, spreadCost, impactCost à la réponse et à l'écran ; marquer « source non enregistrée » avant le 18/11.
- **Dépendances** : nécessaire à AUD-01

### AUD-05 — Les bougies de l'obligation sont datées le dimanche ; la fenêtre de risque perd les dernières séances (P2)

- **Module** : Moteur de marché (obligations), Risque
- **Route** : /markets/UST-2031, /portfolios/:portfolioId (risque)
- **Catégorie** : DATA
- **Statut** : Corrigé (dba39439 ; preuve : 0 bougie d'obligation le week-end, 462 prix recalculés, fenêtre de risque au 23/11 ; rapport EXT-240 § 3) (audit : Confirmé)
- **Comportement observé** : Bougies UST-2031 : 11, 12, 15 (dimanche), 16, 17, 18, 19, 22 (dimanche) novembre ; vendredis 13 et 20 absents. La cotation du même prix 96,261 est datée du 23/11. Le risque du portefeuille d'exemple s'arrête au 19/11 le 24/11.
- **Comportement attendu** : Le prix calculé sur la courbe porte la date de la séance de la courbe ; aucune bougie un week-end.
- **Étapes pour reproduire** : GET /api/v1/market/instruments/UST-2031/candles?timeframe=D1&limit=400 ; GET /api/v1/portfolios/{id}/risk → lastDay.
- **Impact utilisateur** : VaR et volatilité calculées sur une fenêtre en retard de deux séances ; rendements de l'obligation décalés d'un jour par rapport aux autres instruments.
- **Preuve technique** : 03 § 3.2 ; candles_UST-2031.json, risk.json.
- **Fichiers concernés** : services/market-engine (calcul des prix sur courbe, official-data)
- **Recommandation** : Dater à la séance de la courbe officielle ; test « aucune bougie le week-end pour une obligation ».
- **Dépendances** : aucune

### AUD-06 — `task typecheck` est rouge sur main depuis le 20/11 (P2)

- **Module** : Qualité (risk-lab)
- **Route** : —
- **Catégorie** : TECH DEBT
- **Statut** : Corrigé (deb1dd4f ; preuve : `task typecheck` vert le 24/11, rapport EXT-240 § 1) (audit : Confirmé)
- **Comportement observé** : services/risk-lab/tests/test_boe_results.py:23 : mypy comparison-overlap (tuple de float comparé à un tuple de pytest.approx). Introduit par 01127018 (EXT-184), fusionné par la PR #70.
- **Comportement attendu** : `task check` vert sur main.
- **Étapes pour reproduire** : task typecheck (ou cd services/risk-lab && uv run mypy app tests alembic).
- **Impact utilisateur** : La règle « rien n'est déclaré fait sans `task check` vert » n'est plus tenue depuis 4 jours ; le défaut n'a été vu par personne (pas de CI).
- **Preuve technique** : 09 § 2 (code 201 à 08:38).
- **Fichiers concernés** : services/risk-lab/tests/test_boe_results.py
- **Recommandation** : Deux assertions séparées avec pytest.approx ; ajouter `task typecheck` complet à la vérification locale ADR-032.
- **Dépendances** : AUD-07

### AUD-07 — Vingt PR (#75 à #94) fusionnées sans CI, avec une vérification locale incomplète (P2)

- **Module** : Processus (CI)
- **Route** : —
- **Catégorie** : TECH DEBT
- **Statut** : Ouvert (les minutes de GitHub Actions sont toujours épuisées : une exécution échoue en 3 s ; vérification locale ADR-032 notée au journal pour chaque fusion d'EXT-240 ; rejouer la CI sur main et les PR #75 à #101 dès leur retour)
- **Comportement observé** : Chaque PR : job « Dossiers modifiés » non démarré (paiement GitHub Actions), 3 jobs sautés. La vérification locale d'EXT-236-R2 n'a lancé que le typecheck web.
- **Comportement attendu** : ADR-032 : vérification locale complète (task check) notée pour chaque fusion, CI rejouée au retour des minutes.
- **Étapes pour reproduire** : gh pr view 75..94 --json statusCheckRollup ; annotation du job 138207735685.
- **Impact utilisateur** : Des régressions hors du périmètre vérifié peuvent passer (AUD-06 en est une).
- **Preuve technique** : 06 § 5 ; 09 § 2.
- **Fichiers concernés** : .github/workflows, docs/decisions/ADR-032
- **Recommandation** : Rétablir la facturation ou passer à un runner local ; d'ici là, `task check` complet (sans build de jour) noté pour chaque fusion ; rejouer la CI sur main et ces 20 PR.
- **Dépendances** : aucune

### AUD-08 — L'évaluation de Dali est exactement à son seuil sur trois jeux de questions (P2)

- **Module** : Dali (assistant)
- **Route** : /dali, panneau Dali
- **Catégorie** : TECH DEBT
- **Statut** : Corrigé (c375baca ; preuve : principal 101/101, contrôle 30/30, inédit-2 26/30, inédit-3 18/20, seuils inchangés ; reste : inédit 15/15 et rôles 100 % ne peuvent pas avoir deux questions de marge sans baisser leur seuil ; rapport EXT-240 § 4)
- **Comportement observé** : Principal 97,0 % (98/101) pour 97 % ; inédit-2 80,0 % (24/30) pour 80 % ; rôles 100 % pour 100 %. Les 3 échecs du jeu principal sont une seule question en trois langues (« comment est calculé le score de l'Arène ») : Dali répond avec le guide § 4.2 au lieu de F-ARN-01.
- **Comportement attendu** : Une marge d'au moins deux questions par jeu, sans baisser de seuil.
- **Étapes pour reproduire** : task test:java ; lire services/core-api/target/dali-evaluation*.md.
- **Impact utilisateur** : Tout changement de titre, de phrase d'objectif, de glossaire ou d'ADR peut faire échouer le build (déjà vécu : titre de Stratégies gardé, terme retiré).
- **Preuve technique** : 09 § 2 ; DaliEvaluationIntegrationTest.java l. 46-86.
- **Fichiers concernés** : services/core-api learning/domain/DaliEngine.java, DaliLexicon.java ; src/test/resources/dali/*.json
- **Recommandation** : Corriger le classement qui préfère le passage 4.2 du guide à F-ARN-01 (3 questions d'un coup) ; compléter les fiches competition-score, commercial-premium, sharpe-ratio ; enrichir le lexique derja et anglais.
- **Dépendances** : AUD-09

### AUD-09 — 129 fiches du glossaire sur 266 n'ont ni méthode, ni données, ni source, ni norme (P2)

- **Module** : Glossaire (pédagogie)
- **Route** : bulles « C'est quoi ? » de tout le site
- **Catégorie** : DATA
- **Statut** : Corrigé (03fc691b ; preuve : V98 appliquée, 0 fiche incomplète sur 266, bulles SHAP et LIME rendues ; rapport EXT-240 § 4)
- **Comportement observé** : core.glossary_terms : 129 fiches sans les quatre champs (IA 9, données 19, dérivés 14, risque 45, simulation 13, trading 14…), dont shap-value, lime, expected-shortfall, historical-var, sortino-ratio, realized-pnl, unrealized-pnl ; 155 sans leçon liée.
- **Comportement attendu** : Chaque terme montré à l'écran a sa méthode, ses données, sa source et sa norme (EXT-77).
- **Étapes pour reproduire** : SELECT code FROM core.glossary_terms WHERE coalesce(method,'')='' …
- **Impact utilisateur** : Les bulles d'explication des notions les plus techniques (SHAP, LIME, VaR, ES) sont les plus pauvres ; question probable du jury.
- **Preuve technique** : glossary-incomplete.txt (09 § 3) ; rapport EXT-236 § 7.7.
- **Fichiers concernés** : services/core-api/src/main/resources/db/migration (V51__glossaire_ia.sql et suivantes)
- **Recommandation** : Compléter d'abord les termes affichés dans l'Intelligence Lab et le risque (≈ 60), par migration ; vérifier l'évaluation de Dali après chaque lot.
- **Dépendances** : AUD-08

### AUD-10 — Les comptes de démonstration montrent des pages vides ou des données d'essai à la place d'un parcours de démonstration (P2)

- **Module** : Données de démonstration
- **Route** : /structuring, /stress-testing/published, /game-room, /my-analyses, /strategies, /actuarial, /dali
- **Catégorie** : WORKFLOW
- **Statut** : Corrigé (1c673d5e ; preuve : données de démonstration créées par l'interface et gardées par la série suivante ; historique de Dali du trader non vidé, faute d'accord écrit ; rapport EXT-240 § 5)
- **Comportement observé** : Lectures SQL du 24/11 : 0 portefeuille modèle et 0 stress test publié sur toute la plateforme (onglet « Portefeuilles modèles » et page « Stress tests publiés » vides pour tous) ; trader : 0 partie de la Salle des jeux, 0 prédiction ni analyse d'actif enregistrée, un seul backtest (08/11, sans les mesures d'EXT-237), 212 conversations Dali de mesure ; analyste : 0 étude actuarielle ; le compte administrateur de démonstration accumule les traces des parcours (113 → 114 analyses de sentiment et 104 → 106 stress tests pendant la seule série du 24/11, jamais nettoyés) ; pendant une série, les comptes « Parcours … » des tests apparaissent parmi les comptes actifs (un seul reste après le nettoyage).
- **Comportement attendu** : Chaque page du périmètre montre, avec le compte de démonstration de son rôle, un contenu réel et honnête (créé par l'interface), et aucune trace de test.
- **Étapes pour reproduire** : Se connecter avec chaque compte de démonstration et ouvrir les pages citées ; requêtes SQL de 09 § 3.
- **Impact utilisateur** : Démonstration affaiblie (pages vides) ou trompeuse (données d'essai) devant le jury.
- **Preuve technique** : 02 (fiches et captures) ; demo-data.txt, demo-data-after-series.txt ; 10 § « Pour la soutenance ».
- **Fichiers concernés** : infra/scripts (seed), apps/web/e2e (comptes utilisés par les parcours), Taskfile (db:clean-test)
- **Recommandation** : Liste de préparation de la démonstration (10) : publier deux portefeuilles modèles et deux stress tests, jouer un niveau, relancer un backtest, enregistrer une étude actuarielle, par l'interface ; faire tourner les parcours qui écrivent sur des comptes de test, pas sur les comptes de démonstration nommés ; vider l'historique Dali du trader (autorisation requise).
- **Dépendances** : AUD-01 (recréer les portefeuilles d'exemple d'abord)

### AUD-11 — Les logos des instruments passent par le quota par adresse IP du gateway (P2)

- **Module** : Gateway, Marchés
- **Route** : /markets
- **Catégorie** : PERFORMANCE
- **Statut** : Ouvert (lot 3, performance : non commencé, la Formation, EXT-239, passe avant ; le budget de requêtes et l'absence de 429 restent vérifiés à chaque série)
- **Comportement observé** : Premier chargement de Marchés : 20 à 22 logos /api/v1/market/public/logos/{s} sans jeton, comptés sur le quota « api » de l'adresse IP (rafale 80, 20/s), le même que /auth/refresh.
- **Comportement attendu** : Des images statiques hors limiteur, ou une seule requête.
- **Étapes pour reproduire** : task requests:measure -- sortie.jsonl trader : ligne « premier chargement /markets », champ anonymousPaths.
- **Impact utilisateur** : Derrière le NAT d'une école, 30 élèves sur Marchés = 600 à 660 requêtes sur la même clé : 429 probables sur les logos et sur le renouvellement de session (déconnexions). Non mesuré en charge.
- **Preuve technique** : 06 § 4.2 ; req-trader.jsonl du 24/11 ; services/gateway application.yml (quota api, clé userOrClientAddressKeyResolver).
- **Fichiers concernés** : services/gateway/src/main/resources/application.yml ; apps/web features/markets (logos) ; infra Nginx
- **Recommandation** : Servir les logos par Nginx (fichiers statiques ou planche unique) ; ou exclure la route des logos du limiteur.
- **Dépendances** : aucune

### AUD-21 — La performance d'un portefeuille et les signaux de l'IA dépassent le délai du gateway sous charge (504) (P2)

- **Module** : Portefeuilles (performance), IA (signaux)
- **Route** : /dashboard, /portfolios/:portfolioId, /markets/:symbol
- **Catégorie** : PERFORMANCE
- **Statut** : Ouvert (lot 3, performance : non commencé ; aucune réponse 504 dans les quatre séries réelles d'EXT-240, toutes vertes)
- **Comportement observé** : Au repos : GET /api/v1/ai/market-signals/KO 1,4 s puis 3,6 s. Pendant la série réelle (charge 33, swap 12,4 Go) : GET /api/v1/portfolios/{id}/performance 36,9 s puis 10,4 s et GET /api/v1/ai/market-signals/AIR 10,3 s → 504 du gateway (délai de réponse 10 s) ; le parcours trading.spec.ts:89 a échoué sur l'erreur 504 affichée dans la console.
- **Comportement attendu** : Ces routes restent sous la seconde, ou leur calcul est fait en tâche de fond et mis en cache.
- **Étapes pour reproduire** : Lire les journaux du gateway (status 504, durationMs) du 24/11 09:36 et 09:48 ; appeler market-signals deux fois au repos.
- **Impact utilisateur** : Un bloc du tableau de bord ou de la fiche qui reste vide, voire une erreur, dès que la machine est chargée (classe entière connectée en même temps).
- **Preuve technique** : 06 § 4.3 ; 09 § 8 (série réelle) ; docker logs floorlight-gateway-1.
- **Fichiers concernés** : core-api portfolio/application (PerformanceService) ; services/ai-service (market-signals)
- **Recommandation** : Mettre en cache la courbe de performance par portefeuille et par jour, et les signaux par symbole et par séance ; mesurer p95 sous 30 sessions.
- **Dépendances** : aucune

### AUD-28 — Les statistiques d'usage comptent les comptes de test des parcours automatiques comme des « clients réels » (P2)

- **Module** : Administration (statistiques)
- **Route** : /admin/statistics, /dashboard (administrateur)
- **Catégorie** : DATA
- **Statut** : Corrigé (9c7d7b1a ; preuve : « Clients réels » 14 / 53 / 84 actifs au lieu de 122 / 1 365 / 3 232 ; population TEST à part ; 78 comptes supprimés par un administrateur restent comptés, sans preuve ; rapport EXT-240 § 5)
- **Comportement observé** : GET /api/v1/admin/statistics?days=30 : population REAL = 122 clients actifs aujourd'hui, 1 365 sur 7 jours, 3 232 sur 30 jours ; DEMO = 2, 2, 135. La plateforme n'a aucun utilisateur humain en dehors des comptes de démonstration : ces « clients réels » sont les comptes « Parcours … » des séries (3 226 comptes supprimés en base). Le tableau de bord de l'administrateur affiche « Clients actifs aujourd'hui 124 » et « 1 367 sur 7 jours ».
- **Comportement attendu** : Les comptes de parcours automatiques sont exclus ou forment leur propre population (« Tests »), et l'écran le dit.
- **Étapes pour reproduire** : Ouvrir /admin/statistics, choisir « Clients réels » ; ou appeler l'API avec population=REAL.
- **Impact utilisateur** : Un chiffre d'usage présenté comme réel est en fait du trafic de test ; trompeur en soutenance.
- **Preuve technique** : prov3/stat_*.json (09 § 3) ; capture statistiques-admin.
- **Fichiers concernés** : core-api reporting (statistiques), apps/web features/admin/components/StatisticsFiltersBar.tsx
- **Recommandation** : Marquer les comptes de parcours (comme is_demo) et les exclure de « Clients réels » ; ajouter une population « Tests ».
- **Dépendances** : AUD-10

### AUD-12 — Lighthouse téléphone sous l'objectif de 95 sur quatre pages de l'application (au-dessus du seuil de 90) (P3)

- **Module** : Interface
- **Route** : /dashboard, /markets, /strategies, /ai-agent
- **Catégorie** : PERFORMANCE
- **Statut** : Ouvert (lot 3, performance : non commencé ; les pages mesurées restent au-dessus du seuil de 90)
- **Comportement observé** : Médianes du 24/11 (machine calme) : tableau de bord 91, Marchés 94, Stratégies 94, Agent IA 94 (Trader 97 ce jour-là, 93 la veille) ; cause : temps de blocage 273 à 339 ms (exécution JS : chunk commun 509 Ko, 94 à 115 fichiers, 6 à 9 tâches longues). Accueil public et /admin/statistics : voir 05 § 5 bis.
- **Comportement attendu** : 95 ou plus.
- **Étapes pour reproduire** : task lighthouse:session -- /dashboard (et les trois autres) ; lire total-blocking-time et bootup-time.
- **Impact utilisateur** : Chargement plus lent sur un téléphone modeste ; pas de blocage.
- **Preuve technique** : 06 § 4.1 ; 05 § 5 (mesure du 24/11).
- **Fichiers concernés** : apps/web (DashboardPage, MarketsPage, TradePage, AiAgentPage ; chunk commun)
- **Recommandation** : Différer les blocs sous le pli (Arène, Académie, Salle des jeux du tableau de bord ; graphiques secondaires de Marchés ; panneaux d'entraînement de l'Agent IA) ; alléger le chunk commun.
- **Dépendances** : AUD-13

### AUD-13 — Le tableau de bord du trader est à 14 requêtes au premier écran pour un budget de 15 (P3)

- **Module** : Tableau de bord
- **Route** : /dashboard
- **Catégorie** : PERFORMANCE
- **Statut** : Ouvert (lot 3, performance : non commencé ; avec trois instruments suivis, le tableau de bord du trader est à 15 requêtes au premier écran, à la limite du budget)
- **Comportement observé** : 14 au premier écran, 17 page entière (24/11) : portefeuille 5, Arène 2, Académie 2, Salle des jeux 1, bandeau 2, coque 2.
- **Comportement attendu** : Une marge confortable sous 15.
- **Étapes pour reproduire** : task requests:measure -- sortie.jsonl trader.
- **Impact utilisateur** : Le moindre bloc ajouté dépasse le budget.
- **Preuve technique** : 06 § 4.2.
- **Fichiers concernés** : apps/web/src/features/dashboard
- **Recommandation** : Charger Arène, Académie et Salle des jeux à l'apparition dans l'écran → 9 au premier écran.
- **Dépendances** : aucune

### AUD-14 — La validation des champs passe avant le contrôle de permission (400 au lieu de 403) (P3)

- **Module** : core-api (sécurité)
- **Route** : 78 routes d'écriture
- **Catégorie** : SECURITY
- **Statut** : Corrigé (e99f17ba ; preuve : trader POST /admin/announcements {} → 403 sans nom de champ ; matrice des rôles exige 403 ; rapport EXT-240 § 4)
- **Comportement observé** : Un rôle interdit qui envoie un corps vide reçoit 400 VALIDATION_FAILED avec les noms des champs (ex. TRADER POST /api/v1/admin/announcements → audience, title, body). Rien ne s'exécute.
- **Comportement attendu** : 403 avant toute lecture du corps.
- **Étapes pour reproduire** : POST /api/v1/admin/announcements {} avec le jeton du trader.
- **Impact utilisateur** : Divulgation mineure du schéma ; incohérence des codes ; le test de matrice n'exige que « aucun 2xx » pour les écritures.
- **Preuve technique** : 06 § 2.2 ; writes.json (78 lignes).
- **Fichiers concernés** : core-api shared/infrastructure/security/SecurityConfiguration.java ; EndpointRoleMatrixIntegrationTest.java l. 168-177
- **Recommandation** : Règles d'URL par préfixe (/api/v1/admin/** → hasAuthority) dans la chaîne de filtres, ou validation déplacée après l'autorisation ; durcir le test (403 attendu).
- **Dépendances** : aucune

### AUD-15 — HSTS désactivé et APP_ENV=development en service (P3)

- **Module** : Déploiement
- **Route** : toutes
- **Catégorie** : SECURITY
- **Statut** : Ouvert (HSTS et APP_ENV=production relèvent d'un déploiement hors du poste de développement ; aucun tel déploiement dans EXT-240)
- **Comportement observé** : Strict-Transport-Security: max-age=0 ; core-api APP_ENV=development (route interne de création de comptes de démonstration active, non routée).
- **Comportement attendu** : Acceptable sur localhost (ADR-005 § 3) ; à changer pour tout déploiement réel.
- **Étapes pour reproduire** : curl -skI https://localhost:5443/ ; docker exec floorlight-core-api-1 printenv APP_ENV.
- **Impact utilisateur** : Aucun en local ; risque si la configuration est copiée telle quelle sur un serveur.
- **Preuve technique** : 06 § 2.3.
- **Fichiers concernés** : docker-compose.yml (HSTS_MAX_AGE, APP_ENV)
- **Recommandation** : Profil « production » documenté (HSTS ≥ 1 an, APP_ENV=production).
- **Dépendances** : AUD-02

### AUD-16 — Des montants sont sérialisés en notation scientifique (P3)

- **Module** : Moteur de marché (API)
- **Route** : /markets/:symbol (bougies), backtests
- **Catégorie** : DATA
- **Statut** : Corrigé (88930359 ; preuve : `test_decimals.py`, 0 valeur en « E » sur 9 réponses ; rapport EXT-240 § 3) (audit : Confirmé)
- **Comportement observé** : 119 valeurs de bougies en « E » (JPM 23/04/2025 low "2.4E+2") ; capital d'un backtest "1E+4".
- **Comportement attendu** : Décimaux en notation fixe.
- **Étapes pour reproduire** : GET /api/v1/market/instruments/JPM/candles?timeframe=D1&limit=400.
- **Impact utilisateur** : Aucun chiffre faux à l'écran (Number() les lit) ; risque pour les exports et tout traitement texte.
- **Preuve technique** : 03 § 2.
- **Fichiers concernés** : services/market-engine (sérialisation Decimal)
- **Recommandation** : Sérialiser avec format(value, 'f') ou un type Pydantic dédié.
- **Dépendances** : aucune

### AUD-17 — « Demander à Dali » n'est qu'un pictogramme sous ≈ 1 650 px de large (P3)

- **Module** : En-tête
- **Route** : toutes les pages de l'application
- **Catégorie** : UX
- **Statut** : Corrigé (679eee3e ; preuve : à 1 440 px, « Dali » visible ; rapport EXT-240 § 5)
- **Comportement observé** : Libellé visible seulement si la barre du haut fait ≥ 88 rem (DaliButton.tsx:31) ; à 1 440 px (portable 13") : étincelle violette sans info-bulle. Le profil montre ses initiales (compréhensible).
- **Comportement attendu** : Une action principale nommée, ou une info-bulle au survol et au focus.
- **Étapes pour reproduire** : Ouvrir /dashboard à 1 440 px.
- **Impact utilisateur** : Un nouveau venu ne sait pas que l'étincelle ouvre l'assistant.
- **Preuve technique** : 05 (captures 1 440 et 1 024 px) ; DaliButton.tsx, UserMenu.tsx.
- **Fichiers concernés** : apps/web/src/features/dali/components/DaliButton.tsx
- **Recommandation** : Info-bulle Radix, ou libellé court « Dali » dès 1 280 px.
- **Dépendances** : aucune

### AUD-18 — L'intervalle de prédiction annoncé à 80 % ne couvre que 69 % des cas en test (P3)

- **Module** : IA (prédiction)
- **Route** : /markets/:symbol (prédiction)
- **Catégorie** : DATA
- **Statut** : Corrigé en partie (504744b2 ; l'intervalle est nommé par sa couverture mesurée, « 69 % (80 % visés) » ; pas de calibration, qui demanderait un nouvel entraînement ; rapport EXT-240 § 5)
- **Comportement observé** : KO, modèle v116 : intervalLevel 0,8 ; intervalCoverage mesurée 0,686 sur 885 prédictions hors échantillon (les cinq modèles entre 0,686 et 0,719).
- **Comportement attendu** : Un intervalle dont la couverture mesurée est proche du niveau annoncé, ou annoncé à son niveau mesuré.
- **Étapes pour reproduire** : GET /api/v1/ai/predictions/KO → prediction.model.scores[].intervalCoverage.
- **Impact utilisateur** : Incertitude sous-estimée ; l'écran affiche la couverture, mais l'intitulé « 80 % » reste.
- **Preuve technique** : 03 § 5.
- **Fichiers concernés** : services/ai-service (intervalles de prédiction)
- **Recommandation** : Calibrer les intervalles (quantiles empiriques des résidus de test) ou nommer « intervalle mesuré à 69 % ».
- **Dépendances** : aucune

### AUD-19 — La convention d'annualisation du backtest n'est pas écrite dans sa fiche (P3)

- **Module** : Backtest (documentation)
- **Route** : /strategies
- **Catégorie** : TECH DEBT
- **Statut** : Corrigé (fiche F-STR-02 : convention du code écrite ; rapport EXT-240 § 4)
- **Comportement observé** : metrics.py ajoute le capital comme point de départ : 501 rendements dont un nul pour 501 séances ; F-STR-02 dit « n séances ». Écart de 0,05 point sur un rendement annualisé de 21 %.
- **Comportement attendu** : Fiche et code disent la même chose.
- **Étapes pour reproduire** : recompute_backtest.py sur le backtest 22228b1a…
- **Impact utilisateur** : Aucun pour l'utilisateur ; question possible du jury.
- **Preuve technique** : 03 § 3.4.
- **Fichiers concernés** : docs/formules.md (F-STR-02), services/market-engine/app/domain/backtest/metrics.py
- **Recommandation** : Écrire la convention dans F-STR-02 (ou retirer le point de départ).
- **Dépendances** : aucune

### AUD-20 — L'export CSV d'un portefeuille qui n'est pas le sien répond 200 avec un fichier vide (P3)

- **Module** : Historique (API)
- **Route** : /transactions (export)
- **Catégorie** : BUG
- **Statut** : Corrigé (37605c72 ; preuve : export du portefeuille d'un autre compte → 404 PORTFOLIO_NOT_FOUND ; rapport EXT-240 § 4)
- **Comportement observé** : GET /api/v1/executions/export?portfolioId=<autre compte> → 200, en-tête seul ; aucune fuite (0 ligne alors que le portefeuille a une exécution).
- **Comportement attendu** : 404, comme les autres routes d'un portefeuille.
- **Étapes pour reproduire** : Voir 06 § 2.2.
- **Impact utilisateur** : Aucune fuite ; incohérence d'API.
- **Preuve technique** : probe2.json ; idor-export.py.
- **Fichiers concernés** : core-api trading/api/ExecutionHistoryController.java
- **Recommandation** : Vérifier la propriété du portefeuille demandé et répondre 404.
- **Dépendances** : aucune

### AUD-22 — Petite dette de lisibilité : constante dupliquée et composants de plus de 450 lignes (P3)

- **Module** : Interface (code)
- **Route** : —
- **Catégorie** : TECH DEBT
- **Statut** : Corrigé en partie (05429c24 : une seule définition de TRADING_DAYS_PER_YEAR ; découpage des fichiers longs à leur prochaine modification, comme le prévoit la feuille de route)
- **Comportement observé** : TRADING_DAYS_PER_YEAR = 252 dans academy/utils/diagram-formulas.ts et admin/utils/parameter-effects.ts ; MyAnalysesPage.tsx 554 lignes, OrderTicket.tsx 519, LineChart.tsx 517, BacktestSetupForm.tsx 452.
- **Comportement attendu** : Une constante partagée ; des fichiers courts (règle d'or 4).
- **Étapes pour reproduire** : git grep -n TRADING_DAYS_PER_YEAR apps/web/src ; wc -l.
- **Impact utilisateur** : Faible.
- **Preuve technique** : 06 § 1.
- **Fichiers concernés** : voir observé
- **Recommandation** : Constante dans shared/lib ; découper les quatre fichiers à la prochaine modification.
- **Dépendances** : aucune

### AUD-23 — Le rendement 1 jour de l'indice vaut 0,00 % tant que New York n'a pas coté (P3)

- **Module** : Portefeuilles (performance)
- **Route** : /portfolios/:portfolioId
- **Catégorie** : DATA
- **Statut** : Corrigé (4b9c8cdc ; preuve : « pas encore de cours », tests ; rapport EXT-240 § 3) (audit : Confirmé)
- **Comportement observé** : 24/11 matin : benchmarkReturn ONE_DAY = 0.0 ; le point du 24/11 de l'indice recopie celui du 23/11.
- **Comportement attendu** : « Pas encore de cours aujourd'hui » plutôt que 0,00 %.
- **Étapes pour reproduire** : GET /api/v1/portfolios/{id}/performance avant 15 h 30 (Paris).
- **Impact utilisateur** : Comparaison du jour trompeuse le matin.
- **Preuve technique** : performance.json (09 § 3).
- **Fichiers concernés** : core-api portfolio/application (performance)
- **Recommandation** : Rendre null le rendement de l'indice sans clôture du jour, et le dire à l'écran.
- **Dépendances** : aucune

### AUD-24 — « Temps réel » est écrit quand Yahoo publie un délai de 0 minute, alors que Floorlight interroge le fournisseur par intervalles (P3)

- **Module** : Marchés (provenance)
- **Route** : /markets/:symbol
- **Catégorie** : DATA
- **Statut** : Corrigé (4b9c8cdc ; preuve : « sans délai chez Yahoo », tests ; rapport EXT-240 § 3) (audit : Suspecté)
- **Comportement observé** : AAPL : quoteDelayMinutes 0 → « Source réelle en temps réel » (ProvenanceBand.tsx:23) ; l'en-tête dit « Réel différé ».
- **Comportement attendu** : Un libellé qui inclut le délai propre de Floorlight (ex. « temps réel chez Yahoo, relevé toutes les N s »).
- **Étapes pour reproduire** : Ouvrir /markets/AAPL : bande « Données et provenance ».
- **Impact utilisateur** : Contradiction apparente avec l'en-tête « Réel différé ».
- **Preuve technique** : 03 § 2 ; quote-freshness.ts:96-101.
- **Fichiers concernés** : apps/web/src/features/markets/components/ProvenanceBand.tsx, utils/quote-freshness.ts
- **Recommandation** : Dire « temps réel chez le fournisseur » et l'heure du cours ; jamais « temps réel » seul.
- **Dépendances** : aucune

### AUD-25 — Les questions posées à Dali partent chez un fournisseur de modèle externe sans que l'écran le dise (P3)

- **Module** : Dali
- **Route** : /dali, panneau Dali
- **Catégorie** : UX
- **Statut** : Corrigé (07a61ef4 ; preuve : suggestions → writer Groq, phrase et lien avant la première question ; rapport EXT-240 § 4)
- **Comportement observé** : core-api en service : DALI_MODEL_BASE_URL = api.groq.com, modèles qwen/qwen3.8-27b, openai/gpt-oss-120b, openai/gpt-oss-20b, clé définie. L'écran écrit « Reformulé par un modèle de langue, à partir de la source citée » ou « Écrit par un modèle de langue » (DaliAnswer.tsx:76-80), sans nommer le fournisseur ni dire que la question lui est transmise.
- **Comportement attendu** : Une phrase claire avant la première question : « vos questions sont envoyées à <fournisseur> pour reformuler la réponse ; n'y écrivez pas de données personnelles ».
- **Étapes pour reproduire** : docker exec floorlight-core-api-1 printenv DALI_MODEL_BASE_URL ; ouvrir /dali.
- **Impact utilisateur** : Transparence et données personnelles (une question peut contenir un nom ou un montant).
- **Preuve technique** : Configuration du conteneur (24/11, clé non affichée) ; ADR-076 ; DaliAnswer.tsx.
- **Fichiers concernés** : apps/web/src/features/dali/components/DaliChat.tsx, DaliAnswer.tsx
- **Recommandation** : Mention du fournisseur et conseil de prudence dans le panneau et sur /dali ; lien vers la page Sources.
- **Dépendances** : aucune

### AUD-26 — `task audit:site` ne peut pas aboutir : il ne charge pas `.env` et contrôle un thème que personne ne voit (P3)

- **Module** : Outillage de test
- **Route** : —
- **Catégorie** : TECH DEBT
- **Statut** : Corrigé (686bf2cd ; preuve : task audit:site va au bout en 15,7 min, thème réel seulement ; restent deux vrais constats, AUD-27 et AUD-38, corrigés au lot 4 ; rapport EXT-240 § 4)
- **Comportement observé** : Le 24/11 (1 h) : parties client et administrateur arrêtées par le délai de 30 min dans la connexion (session.ts:861 attend une réponse qui ne vient jamais : mot de passe vide, la tâche n'a pas de `dotenv`) ; partie visiteur : 15 constats de contraste en thème sombre forcé sur des pages publiques, dont le thème est fixe et clair depuis EXT-88.
- **Comportement attendu** : La tâche charge `.env` comme `test:e2e:stack`, et axe ne contrôle que le thème réel de chaque espace.
- **Étapes pour reproduire** : task audit:site ; lire la sortie (signIn timeout ; « axe dark color-contrast » sur /, /discover, /learn…).
- **Impact utilisateur** : L'outil d'audit du dépôt reste rouge sans dire pourquoi ; ses vrais constats sont noyés.
- **Preuve technique** : 09 § 8.4 ; Taskfile.yml (audit:site sans dotenv) ; e2e/site-audit.spec.ts:172-188.
- **Fichiers concernés** : Taskfile.yml, apps/web/e2e/site-audit.spec.ts
- **Recommandation** : Ajouter `dotenv: ["../../.env"]` à la tâche ; dans auditAccessibility, ne tester que le thème de l'espace (clair public, sombre application) ; découper la partie client en plusieurs tests.
- **Dépendances** : aucune

### AUD-27 — La liste des places déborde de 8 px à 320 px de large (P3)

- **Module** : Marchés (places)
- **Route** : /markets/places
- **Catégorie** : UX
- **Statut** : Corrigé (2bbf5895 ; preuve : 0 px de débordement à 320 px sur /markets/places ; rapport EXT-240 § 5)
- **Comportement observé** : task audit:site : débordement de 8 px (visiteur) et 6 px (client, administrateur) à 320 px sur /markets/places. Rien à 390 px et au-dessus (captures, 05 § 4).
- **Comportement attendu** : Aucun défilement horizontal, même à 320 px (petits téléphones).
- **Étapes pour reproduire** : Ouvrir /markets/places à 320 px de large.
- **Impact utilisateur** : Faible : seuls les plus petits téléphones.
- **Preuve technique** : site-audit-findings.json.
- **Fichiers concernés** : apps/web/src/features/markets/components (PlacesRegistryPage)
- **Recommandation** : Laisser les colonnes du tableau se replier sous 360 px.
- **Dépendances** : aucune

### AUD-29 — Trois sources officielles (BCE, BRI, OCDE) ne sont plus réimportées depuis le 04/11 (P3)

- **Module** : Données de marché (sources officielles)
- **Route** : /admin/market-data, /dashboard (administrateur)
- **Catégorie** : DATA
- **Statut** : Ouvert (reporté : demande un nouveau téléchargement planifié de trois jeux ; les indicateurs restent datés par leur période et le tableau de bord le signale)
- **Comportement observé** : GET /api/v1/market/data-sources : ECB_DATA, BIS_STATISTICS, OECD_DATA à l'état LATE, relevées le 04/11/2026 (« importées à la demande, pas en continu ») ; le tableau de bord de l'administrateur affiche « Sources à revoir : 3 ».
- **Comportement attendu** : Une réimportation planifiée, ou une cadence affichée qui explique l'âge des données.
- **Étapes pour reproduire** : Ouvrir /dashboard avec l'administrateur ; /admin/market-data, onglet Sources.
- **Impact utilisateur** : Indicateurs macro de ces sources âgés de 20 jours (datés par leur période, donc honnêtes) ; alerte permanente.
- **Preuve technique** : prov3/sources.json.
- **Fichiers concernés** : services/official-data, market-engine data_sources
- **Recommandation** : Tâche planifiée hebdomadaire ; afficher la date de la dernière importation à côté de chaque indicateur.
- **Dépendances** : aucune

### AUD-30 — Deux précisions différentes pour la même variation sur le même écran (« 0,0 % » et « +0,03 % ») (P3)

- **Module** : Tableau de bord
- **Route** : /dashboard (trader)
- **Catégorie** : UX
- **Statut** : Corrigé (fc913e00 ; preuve : « +0,55 % depuis l'ouverture », deux décimales partout ; rapport EXT-240 § 5)
- **Comportement observé** : Carte « P&L total » : « +25,29 USD · 0,0 % depuis l'ouverture » ; carte « Valeur du portefeuille » : « +25,29 USD (+0,03 %) ».
- **Comportement attendu** : Même nombre de décimales pour la même grandeur ; jamais « 0,0 % » pour un portefeuille (docs/02 § 11).
- **Étapes pour reproduire** : Ouvrir /dashboard (trader, portefeuille de concours).
- **Impact utilisateur** : Lecture confuse d'un chiffre clé.
- **Preuve technique** : capture tableau-de-bord-trader (05).
- **Fichiers concernés** : apps/web/src/features/dashboard/components (TraderKpis, PortfolioValueCard)
- **Recommandation** : Deux décimales partout pour une variation de portefeuille.
- **Dépendances** : aucune

### AUD-31 — À 1 440 × 900, le feu de risque du ticket est caché sous le bouton d'achat (P3)

- **Module** : Trader
- **Route** : /trade
- **Catégorie** : UX
- **Statut** : Corrigé (3271175f ; preuve : à 1 440 × 900, feu de risque au-dessus du pied fixe, 812 px contre 830 px ; rapport EXT-240 § 5)
- **Comportement observé** : Le ticket défile dans son propre cadre ; son pied fixe (« Total estimé », « Acheter ») recouvre le cadre « Feu de risque » à l'état initial (capture trader-trader-1440, zone agrandie).
- **Comportement attendu** : Le feu de risque visible avant le bouton d'achat sur un portable de 13 pouces (l'objectif de la page est « acheter ou vendre, après un contrôle du risque »).
- **Étapes pour reproduire** : Ouvrir /trade à 1 440 × 900.
- **Impact utilisateur** : Le contrôle du risque peut passer inaperçu.
- **Preuve technique** : zoom-trade-1440.png (preuves).
- **Fichiers concernés** : apps/web/src/features/trading/components/OrderTicket.tsx
- **Recommandation** : Placer le feu de risque juste au-dessus du pied fixe, ou réduire les champs facultatifs repliés.
- **Dépendances** : aucune

### AUD-32 — Petites incohérences du langage visuel : action en vert, fil d'Ariane différent (P3)

- **Module** : Interface (cohérence)
- **Route** : /stress-testing, /stress-testing/*
- **Catégorie** : UX
- **Statut** : Corrigé (2ee4e435 ; preuve : « Lancer le test » en bleu ; fil d'Ariane des pages filles gardé selon ADR-105 D2 ; rapport EXT-240 § 5)
- **Comportement observé** : Stress testing : la grande tuile « Lancer le test » est verte (le vert est réservé aux gains, pertes et sens d'ordre, docs/02 § 17) ; les pages du stress testing gardent un fil d'Ariane complet (« Accueil › Risk & Quant Lab › … ») alors que les autres pages ont un sur-titre de rubrique depuis EXT-236-R2.
- **Comportement attendu** : Bouton principal bleu ; même en-tête partout.
- **Étapes pour reproduire** : Ouvrir /stress-testing et /stress-testing/published.
- **Impact utilisateur** : Faible.
- **Preuve technique** : grid-2, grid-1 (05).
- **Fichiers concernés** : apps/web/src/features/stress-testing/components
- **Recommandation** : Aligner sur le bouton principal et sur WorkspaceHeader.
- **Dépendances** : aucune

### AUD-33 — La colonne « Frais » de l'historique mélange 2, 4 et 5 décimales (P3)

- **Module** : Historique
- **Route** : /transactions
- **Catégorie** : UX
- **Statut** : Corrigé (cc5b959d ; preuve : colonne Frais aux décimales de la devise, détail exact gardé ; rapport EXT-240 § 5)
- **Comportement observé** : « 3,32235 USD », « 2,0875 USD », « 10,0485 USD », « 0,00 USD » dans la même colonne ; le journal du portefeuille arrondit ces frais au centime (−3,32 ; −5,14).
- **Comportement attendu** : Montants à 2 décimales en USD (F-TRD-03) et même précision dans une colonne.
- **Étapes pour reproduire** : Ouvrir /transactions (trader).
- **Impact utilisateur** : Lecture et cohérence entre écrans.
- **Preuve technique** : captures/transactions-trader-1440.txt l. 77-144.
- **Fichiers concernés** : apps/web/src/features/transactions/components/HistoryTable.tsx
- **Recommandation** : Formater la commission aux décimales de la devise ; détail exact dans le panneau d'une exécution.
- **Dépendances** : aucune

### AUD-34 — `/robots.txt` n'existe pas : Nginx renvoie la page de l'application avec un code 200 (P3)

- **Module** : Nginx (web)
- **Route** : /robots.txt (et tout fichier absent)
- **Catégorie** : TECH DEBT
- **Statut** : Corrigé (2bbf5895 ; preuve : robots.txt réel, Lighthouse SEO 100 ; repli vers l'application non restreint, écrit ; rapport EXT-240 § 5)
- **Comportement observé** : GET https://localhost:5443/robots.txt → 200 text/html (le document de l'application) ; Lighthouse SEO « robots.txt is not valid » sur les 17 pages mesurées (SEO 91-92).
- **Comportement attendu** : Un robots.txt explicite (Disallow pour l'application connectée) ; 404 pour un fichier statique absent.
- **Étapes pour reproduire** : curl -sk -i https://localhost:5443/robots.txt
- **Impact utilisateur** : Faible (application connectée) ; un fichier manquant n'est jamais signalé comme tel.
- **Preuve technique** : 09 § 8.6 ; rapports Lighthouse.
- **Fichiers concernés** : apps/web (Nginx : try_files), public/robots.txt
- **Recommandation** : Ajouter robots.txt ; limiter le repli vers index.html aux routes de l'application.
- **Dépendances** : aucune

### AUD-35 — Chrome signale des problèmes de politique de sécurité du contenu sur 7 pages (P3)

- **Module** : Interface (CSP)
- **Route** : /portfolios, /strategies, /arena, /actuarial, /admin/users, /admin/audit-log, /trade
- **Catégorie** : SECURITY
- **Statut** : Corrigé (commit « aucune violation de CSP » de la PR du lot 2 ; preuve : relevé securitypolicyviolation sur les sept pages après la mise en ligne : 0 violation, avant : 1 par page ; rapport EXT-240 § 4)
- **Comportement observé** : Lighthouse « Bonnes pratiques » 96 : audit inspector-issues, type « Content security policy », sans détail dans le rapport ; aucune erreur de console relevée par les captures sur ces pages.
- **Comportement attendu** : Aucune violation de la CSP.
- **Étapes pour reproduire** : Ouvrir la page avec les outils de développement, onglet Issues.
- **Impact utilisateur** : Probablement nul pour l'utilisateur (ressource bloquée sans effet visible) ; à identifier.
- **Preuve technique** : rapports Lighthouse (09 § 8.6).
- **Fichiers concernés** : apps/web (CSP Nginx, composants concernés)
- **Recommandation** : Identifier la ressource bloquée dans l'onglet Issues et l'autoriser ou la retirer.
- **Dépendances** : aucune

### AUD-36 — Ordre des titres sauté sur « Usage de la plateforme » (accessibilité 99) (P3)

- **Module** : Administration (statistiques)
- **Route** : /admin/statistics
- **Catégorie** : UX
- **Statut** : Corrigé (68b432b3 ; preuve : Lighthouse accessibilité 100 sur /admin/statistics ; rapport EXT-240 § 5)
- **Comportement observé** : Lighthouse accessibilité 99 : heading-order, un h3 (« text-lg ») sans h2 avant lui ; performance 88 mesurée sous une charge de 16 (nouvelle mesure sur machine calme : 09 § 8.6).
- **Comportement attendu** : Titres h1 → h2 → h3 ; accessibilité 100.
- **Étapes pour reproduire** : Lighthouse sur /admin/statistics (compte administrateur).
- **Impact utilisateur** : Navigation par titres moins claire au lecteur d'écran.
- **Preuve technique** : rapport lighthouse-admin-statistics.
- **Fichiers concernés** : apps/web/src/features/admin/components/StatisticsOverview.tsx (et panneaux)
- **Recommandation** : Passer le titre de carte en h2, ou insérer le h2 de section.
- **Dépendances** : aucune

### AUD-37 — Le parcours « mot de passe oublié » lit le mauvais e-mail quand le bon arrive une seconde trop tard (P3)

- **Module** : Outillage de test (parcours réels)
- **Route** : /forgot-password, /reset-password
- **Catégorie** : TECH DEBT
- **Statut** : Corrigé (686bf2cd ; preuve : le parcours « mot de passe oublié » vert trois fois de suite sur la plateforme réelle ; rapport EXT-240 § 4)
- **Comportement observé** : identity.spec.ts:94 échoue deux fois le 24/11 (série et nouveau passage) : le lien lu est celui de « confirmez votre adresse e-mail ». Mailpit montre que l'application a bien envoyé « réinitialisation du mot de passe » 1 s après la demande (202) : linkFromMailpit (session.ts) prend le message le plus récent dès qu'il en existe un, sans filtrer l'objet ni attendre un message postérieur à la demande.
- **Comportement attendu** : Le test attend l'e-mail de réinitialisation (filtre sur l'objet ou sur l'heure).
- **Étapes pour reproduire** : task test:e2e:stack -- e2e/identity.spec.ts ; puis GET http://127.0.0.1:8025/api/v1/search?query=to:oubli-…
- **Impact utilisateur** : Faux rouge qui masque la santé réelle de la série ; le parcours de l'application, lui, fonctionne.
- **Preuve technique** : 09 § 8.3 ; Mailpit (objets et heures des messages) ; journal du gateway (POST /auth/password-reset/request 202).
- **Fichiers concernés** : apps/web/e2e/session.ts (linkFromMailpit), apps/web/e2e/identity.spec.ts:114
- **Recommandation** : Passer l'objet attendu à linkFromMailpit (« réinitialisation ») et attendre qu'il arrive.
- **Dépendances** : aucune

### AUD-38 — Le bouton « Affiché » d'un portefeuille s'appelle « Afficher … » pour les aides techniques (WCAG 2.5.3) (P3)

- **Module** : Portefeuilles
- **Route** : /portfolios
- **Catégorie** : UX
- **Statut** : Corrigé (cdafa3c5 ; preuve : axe, 0 label-content-name-mismatch sur /portfolios ; rapport EXT-240 § 5)
- **Comportement observé** : axe (audit du site, client, thème réel) : label-content-name-mismatch sur /portfolios ; PortfolioCard.tsx:111 : aria-label « Afficher « nom » » alors que le texte visible du portefeuille choisi est « Affiché ».
- **Comportement attendu** : Le nom accessible contient le texte visible (« Affiché : nom »).
- **Étapes pour reproduire** : axe sur /portfolios avec un portefeuille choisi.
- **Impact utilisateur** : Une commande vocale « Affiché » ne trouve pas le bouton ; seul écart axe dans le thème réel des pages de l'application.
- **Preuve technique** : preuves/resultats/audit-site-roles-constats.json ; 05 § 7 bis.
- **Fichiers concernés** : apps/web/src/features/portfolios/components/PortfolioCard.tsx:111
- **Recommandation** : aria-label construit à partir du libellé visible, ou aria-describedby pour le nom du portefeuille.
- **Dépendances** : aucune

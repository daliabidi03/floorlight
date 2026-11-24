# 02 — Audit page par page

Audit EXT-238 · commit `732163e6` · plateforme réelle, 24/11/2026. Une fiche par écran du périmètre (et ses
pages de détail). Chaque fiche dit : l'objectif métier, qui l'utilise, ce qu'on peut y faire, ce qui est
réellement opérationnel et la preuve, les mesures des captures aux quatre largeurs (avec le compte de
démonstration du rôle), les problèmes, leur gravité et la recommandation.

**Gravité** : celle de l'anomalie la plus haute qui touche la page (registre `07`). **Conforme** : aucune
anomalie P0 à P2 propre à la page, mesures propres aux quatre largeurs, parcours de bout en bout vert.

**Bilan des 52 fiches** : Conforme 30 · Non vérifiable 1 · P0 5 · P1 2 · P2 9 · P3 5.

**États** vérifiés pour toutes les pages par des tests du dépôt, sur la plateforme réelle : avec données,
nouveau client sans données, données indisponibles, visiteur et rôle non autorisé (`screen-states.spec.ts`,
`roles.spec.ts`, `screens.spec.ts` : résultats dans `09`) ; chargement et erreur, par les tests de composants
(Vitest, 1 866 verts). Les captures ci-dessous ajoutent l'état réel des comptes de démonstration. Les requêtes
au premier écran sont mesurées à part, selon la méthode du budget (`09` § 8.1).

## `/dashboard`

- **Objectif** : Répondre en un coup d'œil : où en est mon capital, quel est mon risque, que faire ensuite (tableau de bord propre à chaque rôle).
- **Utilisateurs et rôles** : Tous les rôles connectés ; contenu différent par rôle (trader : portefeuille ; analyste : analyses et stress tests ; formateur : apprenants ; administrateur : plateforme).
- **Actions principales** : Choisir le portefeuille affiché ; ouvrir une position, un ordre, une leçon, un concours ; personnaliser et replier des widgets ; visite guidée.
- **Opérationnel (preuves)** : Parcours `dashboard.spec.ts` (5), `roles.spec.ts` (chaque rôle voit exactement son tableau de bord), `screen-states.spec.ts` (avec et sans données) ; requêtes mesurées (14/17 trader).
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Bonjour, Trader » ; réseau calme en 1,0 s à 1 440 px.
- **Captures (analyste)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Bonjour, Analyse » ; réseau calme en 0,7 s à 1 440 px.
- **Captures (instructeur)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Bonjour, Formation » ; réseau calme en 1,0 s à 1 440 px ; 1 phrase(s) d'état vide ou « sans donnée ».
- **Captures (admin)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Bonjour, Admin » ; réseau calme en 0,9 s à 1 440 px ; 1 phrase(s) d'état vide ou « sans donnée ».
- **Captures (debutant)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Bonjour, Débutant » ; réseau calme en 0,9 s à 1 440 px.
- **Lecture des captures** : Hiérarchie nette (salutation, « Où en suis-je ? », chiffres du portefeuille, valeur et répartition, pouls du marché) ; à 768 px la barre latérale passe en icônes, à 390 px tout s'empile proprement. Défauts : « 0,0 % » à côté de « +0,03 % » (AUD-30) ; Dali en pictogramme seul à 1 440 px (AUD-17) ; Salle des jeux à 0 pour le compte de démonstration. Note de l'auditeur (hiérarchie / lisibilité / densité / cohérence / réactivité) : 8 / 7,5 / 7 / 8 / 8.
- **Problèmes** : Le portefeuille montré par défaut au trader est le portefeuille de concours (1 position), pas le portefeuille d'exemple (7 positions) : le choix est possible mais la valeur par défaut n'est pas la plus parlante. Chiffres du portefeuille d'exemple faussés par AUD-01. Budget de requêtes à 14/15 (AUD-13) ; Lighthouse 93 (AUD-12) ; signaux IA lents, 504 sous charge (AUD-21) ; « 0,0 % » à côté de « +0,03 % » pour la même variation (AUD-30) ; Dali en pictogramme seul à 1 440 px (AUD-17) ; pour l'administrateur, « Sources à revoir : 3 » (AUD-29) et des clients actifs qui sont des comptes de test (AUD-28).
- **Gravité** : P0 (via AUD-01)
- **Recommandation** : Corriger AUD-01 avant toute démonstration ; différer les blocs sous le pli ; choisir par défaut le portefeuille le plus récent ou le plus fourni.

## `/markets`

- **Objectif** : Trouver un instrument, suivre son cours et ouvrir sa fiche ; vue publique pour un visiteur.
- **Utilisateurs et rôles** : Tout compte avec `market:read` ; vue publique pour le visiteur (instruments simulés ou calculés seulement, licence Yahoo).
- **Actions principales** : Rechercher (Ctrl+K), filtrer par classe d'actifs et par place, trier, lire les plus fortes variations, actualités et économie, ouvrir une fiche.
- **Opérationnel (preuves)** : Parcours `markets.spec.ts` (10), `asset-classes.spec.ts`, `places.spec.ts`, `realtime.spec.ts` ; cotations temps réel par WebSocket.
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Les marchés » ; réseau calme en 2,9 s à 1 440 px ; 1 phrase(s) d'état vide ou « sans donnée ».
- **Captures (visiteur)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Les marchés » ; réseau calme en 0,7 s à 1 440 px.
- **Lecture des captures** : Rangée de chiffres de la plateforme, liste avec provenance ligne par ligne (« délai non publié », « temps réel »), veille des marchés à droite ; dense mais ordonné ; à 390 px la liste passe en cartes. Note : 8 / 8 / 7 / 8 / 8.
- **Problèmes** : Volume relatif faux (10 à 19×) dans les plus fortes variations (AUD-03) ; 20-22 logos sans jeton sur le quota IP (AUD-11) ; Lighthouse 93 (AUD-12).
- **Gravité** : P1 (AUD-03)
- **Recommandation** : Retirer le volume relatif des séances réelles jusqu'à la correction de AUD-03 ; logos statiques.

## `/markets/:symbol`

- **Objectif** : Comprendre un instrument : graphique, analyse technique et fondamentale, actualités, sentiment, prédiction IA, provenance.
- **Utilisateurs et rôles** : Tout compte avec `market:read` ; vue publique réduite pour le visiteur.
- **Actions principales** : Changer de période et d'unité de temps, afficher des indicateurs, lire les fondamentaux (SEC), les actualités, la prédiction et son explication, poser une alerte de prix, aller trader.
- **Opérationnel (preuves)** : Parcours `markets.spec.ts`, `trend-prediction.spec.ts`, `sentiment.spec.ts`, `market-signals.spec.ts`, `notifications.spec.ts:117` (alerte de prix) ; provenance lue dans l'API (`03` § 2).
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Coca-ColaKO » ; réseau calme en 0,7 s à 1 440 px ; 1 phrase(s) d'état vide ou « sans donnée ».
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Trésor US 4,00 % 2031UST-2031 » ; réseau calme en 1,5 s à 1 440 px ; 2 phrase(s) d'état vide ou « sans donnée ».
- **Captures (visiteur)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Coca-Cola » ; réseau calme en 0,6 s à 1 440 px.
- **Lecture des captures** : En-tête de l'instrument, onglets, graphique en chandeliers, cotation, alerte, horaires, caractéristiques ; provenance écrite sous le graphique. Défaut visible : « Volume de la séance 29 988 173 » dans la bande de cotation contre 490 466 774 dans la bougie du même jour (AUD-03). Note : 8 / 8 / 7 / 8 / 7,5.
- **Problèmes** : Volumes gonflés depuis le 03/11, et deux volumes contradictoires pour la même séance sur la page (bande de cotation 29 988 173, bougie 490 466 774) (AUD-03) ; obligation : bougies datées le dimanche (AUD-05) ; « temps réel » pour AAPL (AUD-24) ; intervalle « 80 % » qui couvre 69 % (AUD-18).
- **Gravité** : P1 (AUD-03)
- **Recommandation** : Voir AUD-03, AUD-05, AUD-18, AUD-24.

## `/markets/places`

- **Objectif** : Voir les places de cotation, leurs horaires et leurs indices.
- **Utilisateurs et rôles** : Tout compte avec `market:read` ; visiteur.
- **Actions principales** : Filtrer, ouvrir la fiche d'une place.
- **Opérationnel (preuves)** : Parcours `places.spec.ts` (3) ; liens officiels vérifiés par `public-links.spec.ts`.
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Places boursières du monde » ; réseau calme en 0,7 s à 1 440 px.
- **Captures (visiteur)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Places boursières du monde » ; réseau calme en 0,6 s à 1 440 px.
- **Problèmes** : Débordement de 8 px à 320 px (AUD-27) ; rien à 390 px et au-dessus.
- **Gravité** : P3 (AUD-27)
- **Recommandation** : Laisser les colonnes se replier sous 360 px.

## `/markets/places/:mic`

- **Objectif** : Horaires, jours fermés, indice principal, composants et site officiel d'une place.
- **Utilisateurs et rôles** : Tout compte avec `market:read` ; visiteur.
- **Actions principales** : Lire l'état de la séance, ouvrir un composant, suivre le lien officiel.
- **Opérationnel (preuves)** : Parcours `places.spec.ts`.
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Euronext - Euronext Paris » ; réseau calme en 0,7 s à 1 440 px.
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/trade`

- **Objectif** : Acheter ou vendre après un contrôle du risque, avec l'estimation des coûts.
- **Utilisateurs et rôles** : Trader et administrateur (`order:place`).
- **Actions principales** : Choisir l'instrument, le sens, le type (marché, limite, stop, stop limite), la quantité ; lire l'estimation (fourchette, impact, frais) et le feu de risque ; poser des protections ; suivre et annuler ses ordres.
- **Opérationnel (preuves)** : Parcours `trading.spec.ts` (3), `risk-limits.spec.ts`, `protections.spec.ts`, `notifications.spec.ts:38` ; frais recalculés (`03` § 3.3).
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Terminal de trading » ; réseau calme en 0,7 s à 1 440 px ; 1 phrase(s) d'état vide ou « sans donnée ».
- **Captures (analyste)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Accès non autorisé » ; réseau calme en 0,6 s à 1 440 px.
- **Lecture des captures** : Ticket à gauche, zone de l'instrument à droite ; état initial clair (« Choisissez un instrument »). À 1 440 × 900, le feu de risque est caché sous le pied fixe du ticket (AUD-31) ; liste de suivi vide pour le compte de démonstration. Note : 7,5 / 8 / 7 / 8 / 8.
- **Problèmes** : Un ordre en attente peut être exécuté à un prix de rejeu quand le mode change (AUD-01) ; à 1 440 × 900 le feu de risque est caché sous le pied fixe du ticket (AUD-31) ; Lighthouse 93, CLS 0,02 (AUD-12).
- **Gravité** : P0 (via AUD-01)
- **Recommandation** : Voir AUD-01.

## `/portfolios`

- **Objectif** : Voir ses portefeuilles, leur valeur, leur performance et leur risque.
- **Utilisateurs et rôles** : Trader et administrateur (`portfolio:manage`).
- **Actions principales** : Ouvrir un portefeuille (devise, capital), le renommer, le réinitialiser, ouvrir sa fiche.
- **Opérationnel (preuves)** : Parcours `portfolios.spec.ts` (5), `positions.spec.ts`, `risk.spec.ts` ; recalcul complet `03` § 3.
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Mes portefeuilles » ; réseau calme en 0,8 s à 1 440 px.
- **Lecture des captures** : Synthèse par portefeuille avec courbe et spectre de répartition ; badges « Concours », « Exemple ». Note : 8 / 8 / 7,5 / 8 / 8.
- **Problèmes** : Valeurs justes mais entrées faussées par AUD-01 (portefeuille d'exemple) ; bouton « Affiché » nommé « Afficher … » pour les aides techniques (AUD-38).
- **Gravité** : P0 (via AUD-01)
- **Recommandation** : Voir AUD-01.

## `/portfolios/:portfolioId`

- **Objectif** : Suivre un portefeuille : valeur, positions, performance contre un indice, risque, répartition, journal, recommandations.
- **Utilisateurs et rôles** : Propriétaire du portefeuille (`portfolio:manage`) ; 403/404 pour un autre compte (sondes IDOR).
- **Actions principales** : Lire les positions ouvertes et fermées, la VaR et l'ES, la répartition, le journal ; poser des protections et des limites ; demander une recommandation et un rééquilibrage ; rapport hebdomadaire PDF.
- **Opérationnel (preuves)** : Recalcul indépendant : 42/42 grandeurs et toutes les mesures de risque conformes (`03` § 3.1-3.2) ; parcours `portfolios`, `positions`, `risk`, `risk-limits`, `recommendations`.
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Portefeuille d'exemple » ; réseau calme en 1,3 s à 1 440 px ; 7 phrase(s) d'état vide ou « sans donnée ».
- **Lecture des captures** : Quatre chiffres clés, performance contre le S&P 500 avec tableau des périodes, puis positions, risque, journal ; très long à 390 px (17 390 px). Badge « Simulé » (argent virtuel) à côté du titre, « Réel différé » sur la performance. Note : 8 / 8 / 6,5 / 8 / 7.
- **Problèmes** : AUD-01 (exécutions à des prix de rejeu dans le portefeuille d'exemple) ; AUD-05 (fenêtre de risque arrêtée au 19/11) ; AUD-23 (indice à 0,00 % le matin) ; AUD-04 (source des exécutions absente).
- **Gravité** : P0 (via AUD-01)
- **Recommandation** : Voir AUD-01, AUD-04, AUD-05, AUD-23.

## `/transactions`

- **Objectif** : Retrouver, filtrer, trier et exporter toutes ses exécutions.
- **Utilisateurs et rôles** : Trader et administrateur.
- **Actions principales** : Filtrer par période, symbole, sens, type ; trier ; ouvrir le détail d'une exécution ; dictionnaire des colonnes ; export CSV.
- **Opérationnel (preuves)** : Parcours `history.spec.ts:46` ; sondes : export d'un autre portefeuille sans fuite.
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Historique des transactions » ; réseau calme en 0,7 s à 1 440 px.
- **Lecture des captures** : Chiffres de l'historique, filtres compacts, registre ; la première ligne est la vente AAPL à 221,49 USD du rejeu (AUD-01) ; frais à 4 ou 5 décimales (AUD-33). Note : 8 / 7 / 8 / 7,5 / 8.
- **Problèmes** : La source du prix, le prix de référence et les coûts de fourchette et d'impact ne sont pas affichés (AUD-04) ; la première ligne est la vente AAPL du rejeu (AUD-01) ; frais à 4 ou 5 décimales (AUD-33) ; export d'un portefeuille étranger en 200 vide (AUD-20).
- **Gravité** : P2 (AUD-04)
- **Recommandation** : Ajouter la provenance et les coûts au détail d'une exécution.

## `/strategies`

- **Objectif** : Concevoir, tester et comparer des stratégies sur des données historiques ; en passer une en direct.
- **Utilisateurs et rôles** : Trader, analyste, administrateur (`strategy:run`).
- **Actions principales** : Choisir des stratégies (bibliothèque ou constructeur sans code), instrument, période, capital, frais ; lancer ; comparer à l'achat-conservation ; éprouver la robustesse ; ranger dans Mes analyses ; passer en direct et arrêter.
- **Opérationnel (preuves)** : Parcours `strategies.spec.ts` (6) ; recalcul du backtest d'exemple conforme (`03` § 3.4) ; critique indépendante EXT-236-R2 8/8,5/8/8/8.
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Stratégies et backtesting » ; réseau calme en 0,7 s à 1 440 px ; 3 phrase(s) d'état vide ou « sans donnée ».
- **Lecture des captures** : Trois colonnes à 1 440 px (réglages, espace de backtest, journal), état vide en cinq étapes ; stratégie en direct listée. Note : 8 / 8 / 8 / 8 / 8 (critique indépendante EXT-236-R2 : 8 / 8,5 / 8 / 8 / 8).
- **Problèmes** : Le seul backtest du trader date du 08/11 : les mesures d'EXT-237 y sont « Non calculé » (AUD-10) ; convention d'annualisation non écrite (AUD-19).
- **Gravité** : P2 (AUD-10)
- **Recommandation** : Relancer un backtest de démonstration avant la soutenance.

## `/ai-agent`

- **Objectif** : Entraîner et évaluer un agent de trading sur des données historiques, et lire ses décisions expliquées.
- **Utilisateurs et rôles** : Trader, analyste, administrateur (`ai:use`).
- **Actions principales** : Choisir l'instrument et l'algorithme, entraîner (tâche longue), lire le verdict, la comparaison à l'achat-conservation, le journal des décisions et leur explication, donner un avis.
- **Opérationnel (preuves)** : Parcours `trading-agent.spec.ts` (3) ; critique indépendante EXT-236-R2 8/8,5/7,5/7,5/8 (écart noté).
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Agent de trading IA » ; réseau calme en 1,2 s à 1 440 px ; 1 phrase(s) d'état vide ou « sans donnée ».
- **Lecture des captures** : Configuration, performance comparée (« Ne bat pas sa référence sur le test »), analyse du modèle (SHAP, LIME, limites), fiche du modèle ; très long à 390 px (13 537 px). Note : 8 / 7,5 / 6,5 / 8 / 7 (critique indépendante EXT-236-R2 : 8 / 8,5 / 7,5 / 7,5 / 8).
- **Problèmes** : Lighthouse 94 depuis EXT-236-R2 (97 avant) (AUD-12) ; lisibilité et proportions à 7,5 (critique R2) ; fiches `shap-value` et `lime` incomplètes (AUD-09).
- **Gravité** : P2 (AUD-09)
- **Recommandation** : Différer les panneaux d'entraînement ; compléter les fiches SHAP et LIME.

## `/my-analyses`

- **Objectif** : Retrouver, comparer, rouvrir et exporter toutes ses analyses (backtests, prédictions, agent, stress tests, actuariat).
- **Utilisateurs et rôles** : Qui a au moins une permission d'analyse (trader, analyste, administrateur).
- **Actions principales** : Filtrer, prévisualiser, rouvrir, comparer des backtests, exporter.
- **Opérationnel (preuves)** : Parcours `my-analyses.spec.ts`, `strategies.spec.ts:236`, `actuarial.spec.ts:120` ; critique indépendante EXT-236-R2 8/8/8/7,5/8 (écart noté).
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Mes analyses » ; réseau calme en 0,7 s à 1 440 px.
- **Captures (analyste)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Mes analyses » ; réseau calme en 0,7 s à 1 440 px.
- **Lecture des captures** : Historique filtrable à gauche, aperçu à droite ; seulement deux analyses pour le trader de démonstration. Note : 8 / 8 / 8 / 8 / 8 (critique indépendante EXT-236-R2 : 8 / 8 / 8 / 7,5 / 8).
- **Problèmes** : Peu de contenu pour les comptes de démonstration (trader : 1 backtest du 08/11, 1 entraînement, 1 scénario ; analyste : 0 étude actuarielle) (AUD-10).
- **Gravité** : P2 (AUD-10)
- **Recommandation** : Créer des analyses de démonstration par l'interface (voir `10`).

## `/structuring`

- **Objectif** : Lire les portefeuilles modèles, les politiques de diversification et les produits ; l'analyste construit et publie.
- **Utilisateurs et rôles** : Lecture : tout compte avec `structuring:read` ; construction : analyste et administrateur (`structuring:manage`).
- **Actions principales** : Construire un modèle (lignes, parts, total 100 %), le publier ; adopter une politique ; lire la méthode.
- **Opérationnel (preuves)** : Parcours `structuring.spec.ts` (2) ; critique indépendante EXT-236-R2 8/8,5/8/8/8.
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Structuration financière » ; réseau calme en 0,7 s à 1 440 px ; 1 phrase(s) d'état vide ou « sans donnée ».
- **Captures (analyste)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Structuration financière » ; réseau calme en 0,6 s à 1 440 px.
- **Lecture des captures** : Trader : onglet « Portefeuilles modèles » vide (« Aucun portefeuille modèle pour l'instant ») ; analyste : construction en deux panneaux, propre. Note : 8 / 8 / 8 / 8 / 8 (critique indépendante EXT-236-R2 : 8 / 8,5 / 8 / 8 / 8).
- **Problèmes** : **Aucun portefeuille modèle sur la plateforme** (0 en base) : l'onglet « Portefeuilles modèles » est vide pour tous (AUD-10).
- **Gravité** : P2 (AUD-10)
- **Recommandation** : Créer un ou deux modèles publiés par l'interface avant la soutenance.

## `/academy`

- **Objectif** : Apprendre : parcours, leçons, exercices, quiz, scénarios et stratégies avancées.
- **Utilisateurs et rôles** : Tout compte avec `academy:learn`.
- **Actions principales** : Choisir un parcours, ouvrir la leçon suivante, lire les fiches des classes d'actifs.
- **Opérationnel (preuves)** : Parcours `academy.spec.ts` (4) ; `guided-tour.spec.ts`.
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Académie Floorlight » ; réseau calme en 0,7 s à 1 440 px.
- **Lecture des captures** : Prochaine étape mise en avant, question libre, fiches des classes d'actifs. Note : 8 / 8 / 8 / 8 / 8.
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/academy/lessons/:slug`

- **Objectif** : Lire une leçon courte, manipuler son schéma, répondre au quiz, aller pratiquer.
- **Utilisateurs et rôles** : Tout compte avec `academy:learn`.
- **Actions principales** : Lire, manipuler, répondre, passer à la leçon suivante.
- **Opérationnel (preuves)** : Parcours `academy.spec.ts:62`, `:139` ; leçon inconnue : `:122`.
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Ce qui se passe sur un marché » ; réseau calme en 0,7 s à 1 440 px.
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/academy/evaluations/:level`

- **Objectif** : Évaluation finale d'un parcours : 10 questions tirées au sort, corrigées et expliquées.
- **Utilisateurs et rôles** : Tout compte avec `academy:learn`.
- **Actions principales** : Commencer, répondre, lire les corrections.
- **Opérationnel (preuves)** : Parcours `academy.spec.ts:139`.
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « (aucun h1) » ; réseau calme en 0,6 s à 1 440 px.
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/academy/progress`

- **Objectif** : Voir ses leçons validées, ses scores et ses compétences.
- **Utilisateurs et rôles** : Tout compte avec `academy:learn`.
- **Actions principales** : Lire, reprendre une leçon.
- **Opérationnel (preuves)** : Parcours `academy.spec.ts:139` (après validation).
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Ma progression » ; réseau calme en 0,7 s à 1 440 px ; 3 phrase(s) d'état vide ou « sans donnée ».
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/academy/scenarios`

- **Objectif** : Jouer une crise (krach, hausse des taux, bulle, flash crash, crise de liquidité).
- **Utilisateurs et rôles** : Tout compte avec `academy:learn`.
- **Actions principales** : Choisir un scénario, démarrer une partie.
- **Opérationnel (preuves)** : Parcours `scenarios.spec.ts`, `scenario-admin.spec.ts:20`.
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Scénarios de marché » ; réseau calme en 0,7 s à 1 440 px.
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/academy/scenarios/runs/:runId`

- **Objectif** : Jouer une crise séance par séance, puis lire le débriefing.
- **Utilisateurs et rôles** : Propriétaire de la partie.
- **Actions principales** : Passer des ordres simulés, avancer d'une séance, lire le débriefing, comparer à l'agent.
- **Opérationnel (preuves)** : Parcours `scenarios.spec.ts` ; données simulées étiquetées.
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « La crise de 2008 » ; réseau calme en 0,7 s à 1 440 px ; 1 phrase(s) d'état vide ou « sans donnée ».
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/academy/advanced-strategies`

- **Objectif** : Options (Black-Scholes), diagrammes de gain et de perte, couverture, trading de paires.
- **Utilisateurs et rôles** : Tout compte avec `academy:learn`.
- **Actions principales** : Composer une stratégie d'options, une couverture, un backtest de paires.
- **Opérationnel (preuves)** : Parcours `advanced-strategies.spec.ts` (3).
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Stratégies avancées » ; réseau calme en 0,7 s à 1 440 px ; 2 phrase(s) d'état vide ou « sans donnée ».
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/game-room`

- **Objectif** : S'entraîner sur vingt niveaux de crises réelles et de mondes inventés.
- **Utilisateurs et rôles** : Trader et administrateur (`game_room:play`).
- **Actions principales** : Choisir un chapitre et un niveau, lire le briefing, démarrer.
- **Opérationnel (preuves)** : Parcours `game-room.spec.ts:18`, `game-room-interface.spec.ts` (2), `game-room-admin.spec.ts` (2).
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Salle des jeux » ; réseau calme en 0,8 s à 1 440 px.
- **Lecture des captures** : Score cumulé, niveaux réussis, chapitres et niveaux (fermés tant que le précédent n'est pas réussi) ; tout à 0 pour le compte de démonstration. Note : 8 / 8 / 8 / 8 / 8.
- **Problèmes** : Le trader de démonstration n'a joué aucun niveau (0 partie) : progression et classement vides pour lui (AUD-10).
- **Gravité** : P3 (AUD-10)
- **Recommandation** : Jouer un niveau avec le compte de démonstration avant la soutenance.

## `/game-room/runs/:gameRunId`

- **Objectif** : Une partie : séance par séance, puis le rapport de fin de niveau.
- **Utilisateurs et rôles** : Propriétaire de la partie.
- **Actions principales** : Agir, avancer, lire la baisse maximale autorisée, le rapport.
- **Opérationnel (preuves)** : Parcours `game-room.spec.ts:18` (réussite du premier niveau et classement).
- **Problèmes** : Non capturé : aucune partie du trader de démonstration à ouvrir.
- **Gravité** : Non vérifiable (capture)
- **Recommandation** : —

## `/arena`

- **Objectif** : Participer à des concours et des défis, comparer ses résultats (classement ajusté au risque).
- **Utilisateurs et rôles** : Trader et administrateur (concourir) ; formateur (gérer, sans concourir).
- **Actions principales** : S'inscrire à un concours, lire les classements et les défis ; le formateur crée, publie, annonce, archive.
- **Opérationnel (preuves)** : Parcours `arena.spec.ts:40` (concours écrit, rejoint, tradé, classé puis archivé), `statistics.spec.ts:69`.
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Arène des traders » ; réseau calme en 0,7 s à 1 440 px ; 1 phrase(s) d'état vide ou « sans donnée ».
- **Captures (instructeur)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Arène des traders » ; réseau calme en 0,7 s à 1 440 px ; 1 phrase(s) d'état vide ou « sans donnée ».
- **Lecture des captures** : Étapes d'un concours, concours listés avec dates et capital, explication du score (formule) ; le « Concours de démonstration » n'a aucun inscrit. Note : 8 / 8 / 7,5 / 8 / 8.
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/arena/competitions/:competitionId`

- **Objectif** : Règles, dates, ma participation et classement d'un concours.
- **Utilisateurs et rôles** : Participants et gestionnaires.
- **Actions principales** : Rejoindre, lire son score et son explication, lire les annonces ; gérer (formateur).
- **Opérationnel (preuves)** : Parcours `arena.spec.ts:40`.
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Concours de la promotion » ; réseau calme en 0,7 s à 1 440 px.
- **Problèmes** : Clôture d'un concours non observable pendant l'audit (aucun concours terminé) : Non vérifiable.
- **Gravité** : Conforme
- **Recommandation** : —

## `/academy/learners`

- **Objectif** : Suivre la progression de ses apprenants.
- **Utilisateurs et rôles** : Formateur et administrateur (`learner_progress:read`).
- **Actions principales** : Filtrer, ouvrir la progression d'un élève.
- **Opérationnel (preuves)** : Parcours `roles.spec.ts` (tableau de bord du formateur), `learning-content.spec.ts:43` (« suivie »).
- **Captures (instructeur)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Suivi des apprenants » ; réseau calme en 0,6 s à 1 440 px.
- **Lecture des captures** : Tableau des élèves, 200 clients synthétiques marqués « Démonstration ». Note : 8 / 8 / 8 / 8 / 8.
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/academy/learners/:userId`

- **Objectif** : Parcours, scores, compétences et activité d'un élève.
- **Utilisateurs et rôles** : Formateur et administrateur.
- **Actions principales** : Lire.
- **Opérationnel (preuves)** : Capture ; `learning-content.spec.ts:43`.
- **Captures (instructeur)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Progression de Trader (démo) » ; réseau calme en 0,6 s à 1 440 px ; 3 phrase(s) d'état vide ou « sans donnée ».
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/stress-testing`

- **Objectif** : Éprouver des banques conventionnelles et islamiques face à des scénarios, avec modèles, résultats et explications.
- **Utilisateurs et rôles** : Analyste et administrateur (`stress_test:run`).
- **Actions principales** : Lire le panel (sources officielles), composer et générer des scénarios, lancer un stress test, comparer des modèles, lire les résultats et explications, publier.
- **Opérationnel (preuves)** : Parcours `stress-testing.spec.ts` (7), `stress-admin.spec.ts`, `demo-story.spec.ts` (banque fragile).
- **Captures (analyste)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Stress testing bancaire » ; réseau calme en 0,7 s à 1 440 px.
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Accès non autorisé » ; réseau calme en 0,6 s à 1 440 px.
- **Lecture des captures** : Chaîne d'étapes, banque, scénario, sévérité, grande tuile « Lancer le test » en vert (AUD-32) ; le verdict affiché est celui du dernier test (07/11, anciens profils pédagogiques, étiquetés « Simulé »), sous une banque réelle sélectionnée. Note : 7,5 / 8 / 7 / 7 / 8.
- **Problèmes** : Le verdict affiché est celui du dernier test de l'analyste (07/11, anciens profils pédagogiques et une banque fictive, étiquetés « Simulé ») sous la banque réelle sélectionnée (AUD-10) ; tuile « Lancer le test » en vert (AUD-32).
- **Gravité** : P2 (AUD-10)
- **Recommandation** : Relancer un test sur des banques réelles avant la soutenance ; bouton principal bleu.

## `/stress-testing/results/:runId`

- **Objectif** : Un stress test enregistré : verdict, indicateurs, trajectoires et banques.
- **Utilisateurs et rôles** : Analyste et administrateur.
- **Actions principales** : Lire, exporter le rapport PDF, publier.
- **Opérationnel (preuves)** : Parcours `stress-testing.spec.ts:101`.
- **Captures (analyste)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Hausse des taux » ; réseau calme en 0,7 s à 1 440 px.
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/stress-testing/published`

- **Objectif** : Lire comment les banques tiennent les crises publiées par les analystes.
- **Utilisateurs et rôles** : Tout compte avec `stress_results:read`.
- **Actions principales** : Lire un stress test publié et son rapport.
- **Opérationnel (preuves)** : Parcours `stress-admin.spec.ts` (publier, archiver).
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Stress tests publiés » ; réseau calme en 0,7 s à 1 440 px ; 1 phrase(s) d'état vide ou « sans donnée ».
- **Lecture des captures** : État vide clair, bouton d'export désactivé ; parcours de transparence dessous ; fil d'Ariane complet différent des autres pages (AUD-32). Note : 7,5 / 8 / 7 / 7 / 8.
- **Problèmes** : **Aucun stress test publié** sur la plateforme (0 en base) : la page est vide pour tous les comptes (AUD-10).
- **Gravité** : P2 (AUD-10)
- **Recommandation** : Publier un ou deux stress tests par l'interface avant la soutenance.

## `/stress-testing/scenarios-and-thresholds`

- **Objectif** : Scénarios publiés pour tous et seuils des zones verte, orange, rouge.
- **Utilisateurs et rôles** : Analyste (lecture) ; administrateur (gestion, `stress_scenario:manage`).
- **Actions principales** : Lire, créer, archiver un scénario ; régler un seuil (audité).
- **Opérationnel (preuves)** : Parcours `stress-admin.spec.ts:21`.
- **Captures (analyste)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Scénarios et seuils » ; réseau calme en 0,6 s à 1 440 px.
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/actuarial`

- **Objectif** : Tarifer une assurance, en calculer les marges, la sinistralité, le provisionnement et la ruine.
- **Utilisateurs et rôles** : Analyste et administrateur (`actuarial:use`).
- **Actions principales** : Créer un produit, entraîner et comparer des modèles de prime, expliquer une prime, provisionner (méthodes côte à côte), simuler la ruine.
- **Opérationnel (preuves)** : Parcours `actuarial.spec.ts` (5), `demo-story.spec.ts` (produit déficitaire).
- **Captures (analyste)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Tarifer une assurance » ; réseau calme en 0,7 s à 1 440 px.
- **Lecture des captures** : Parcours guidé « De la donnée à la ruine » avec la source du jeu (freMTPL2), puis onglets métier. Note : 8 / 8 / 7,5 / 8 / 8.
- **Problèmes** : Analyste de démonstration sans étude actuarielle enregistrée (AUD-10).
- **Gravité** : P3 (AUD-10)
- **Recommandation** : Enregistrer une étude de provisionnement de démonstration.

## `/admin/users`

- **Objectif** : Gérer les comptes collaborateurs et clients, leurs rôles et permissions.
- **Utilisateurs et rôles** : Administrateur (`user:read`, `user:manage`).
- **Actions principales** : Inviter, filtrer, trier, déconnecter, réinitialiser, renommer, désactiver en lot, supprimer, exporter, matrice des rôles.
- **Opérationnel (preuves)** : Parcours `admin-users.spec.ts`, `admin-tables.spec.ts:32` ; sondes RBAC (`06`).
- **Captures (admin)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Utilisateurs et rôles » ; réseau calme en 0,7 s à 1 440 px.
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Accès non autorisé » ; réseau calme en 0,7 s à 1 440 px.
- **Lecture des captures** : Tableau des comptes avec tri, colonnes, vues, export ; la liste commence par le compte de test « Parcours chiffres » créé par l'audit du site (avant nettoyage). Note : 8 / 8 / 8 / 8 / 8.
- **Problèmes** : Le compte de test « Parcours chiffres » (créé par `task audit:site`) apparaissait en tête de liste avant le nettoyage (AUD-10, AUD-26).
- **Gravité** : P3 (AUD-10)
- **Recommandation** : Nettoyage automatique après `audit:site`.

## `/admin/role-preview`

- **Objectif** : Voir le menu et le tableau de bord de chaque rôle, en lecture seule (ouverture inscrite au journal).
- **Utilisateurs et rôles** : Administrateur.
- **Actions principales** : Choisir un rôle, lire.
- **Opérationnel (preuves)** : Capture ; écriture refusée aux autres rôles (sondes).
- **Captures (admin)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Aperçu par rôle » ; réseau calme en 0,6 s à 1 440 px ; 2 phrase(s) d'état vide ou « sans donnée ».
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/admin/market-data`

- **Objectif** : Instruments, sources de données, flux d'actualités et places.
- **Utilisateurs et rôles** : Administrateur (`market_data:manage`).
- **Actions principales** : Modifier, archiver, réactiver un flux, un instrument, une source (audité) ; filtrer.
- **Opérationnel (preuves)** : Parcours `market-data.spec.ts` (3).
- **Captures (admin)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Données de marché » ; réseau calme en 0,7 s à 1 440 px.
- **Problèmes** : Trois sources officielles (BCE, BRI, OCDE) en retard depuis le 04/11 (AUD-29).
- **Gravité** : P3 (AUD-29)
- **Recommandation** : Réimportation planifiée.

## `/admin/learning-content`

- **Objectif** : Gérer parcours, leçons, quiz et exercices.
- **Utilisateurs et rôles** : Formateur et administrateur (`learning_content:manage`).
- **Actions principales** : Créer, modifier, publier, déplacer, archiver.
- **Opérationnel (preuves)** : Parcours `learning-content.spec.ts:43`.
- **Captures (admin)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Contenus pédagogiques » ; réseau calme en 0,6 s à 1 440 px.
- **Captures (instructeur)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Contenus pédagogiques » ; réseau calme en 0,6 s à 1 440 px.
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/admin/learning-content/new-lesson`

- **Objectif** : Écrire une leçon en brouillon.
- **Utilisateurs et rôles** : Formateur et administrateur.
- **Actions principales** : Remplir, enregistrer.
- **Opérationnel (preuves)** : Parcours `learning-content.spec.ts:43`.
- **Captures (admin)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Nouvelle leçon » ; réseau calme en 0,7 s à 1 440 px.
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/admin/learning-content/lessons/:slug`

- **Objectif** : Contenu, quiz et exercices d'une leçon ; publier ou archiver.
- **Utilisateurs et rôles** : Formateur et administrateur.
- **Actions principales** : Modifier, publier, archiver.
- **Opérationnel (preuves)** : Parcours `learning-content.spec.ts:43`.
- **Captures (admin)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Ce qui se passe sur un marché » ; réseau calme en 0,7 s à 1 440 px.
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/admin/ai-data`

- **Objectif** : Jeux de données d'entraînement : source, licence, version, usage.
- **Utilisateurs et rôles** : Administrateur (`ai_data:manage`).
- **Actions principales** : Exclure ou réintégrer un jeu de données (audité).
- **Opérationnel (preuves)** : Parcours `ai-data.spec.ts` (2).
- **Captures (admin)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Données des modèles d'IA » ; réseau calme en 0,7 s à 1 440 px.
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/admin/ai-models`

- **Objectif** : Comparer, activer et réentraîner les modèles d'IA.
- **Utilisateurs et rôles** : Administrateur (`ai_model:manage`).
- **Actions principales** : Entraîner, comparer à la référence, activer une version.
- **Opérationnel (preuves)** : Parcours `trend-prediction.spec.ts:51`, `asset-scores.spec.ts`.
- **Captures (admin)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Modèles d'IA » ; réseau calme en 0,7 s à 1 440 px ; 3 phrase(s) d'état vide ou « sans donnée ».
- **Problèmes** : Aucun modèle de prédiction ne bat la référence naïve sur KO (`03` § 5) : c'est affiché, c'est honnête.
- **Gravité** : Conforme
- **Recommandation** : —

## `/admin/market-scenarios`

- **Objectif** : Écrire et gérer les scénarios de marché jouables.
- **Utilisateurs et rôles** : Formateur et administrateur (`market_scenario:manage`).
- **Actions principales** : Écrire, voir jouable, archiver.
- **Opérationnel (preuves)** : Parcours `scenario-admin.spec.ts:20`.
- **Captures (admin)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Scénarios de marché » ; réseau calme en 0,6 s à 1 440 px.
- **Captures (instructeur)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Scénarios de marché » ; réseau calme en 0,6 s à 1 440 px.
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/admin/simulation-settings`

- **Objectif** : Mode du moteur de marché, volatilités, dérives, sauts, vitesse du rejeu, paramètres d'exécution, filtre islamique.
- **Utilisateurs et rôles** : Administrateur (`simulation_settings:manage`).
- **Actions principales** : Changer le mode (Réel différé, Rejeu, Simulé), régler un instrument, une courbe, les paramètres d'exécution ; tout est audité.
- **Opérationnel (preuves)** : Parcours `simulation-settings.spec.ts` (5).
- **Captures (admin)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Paramètres de simulation » ; réseau calme en 0,6 s à 1 440 px.
- **Lecture des captures** : Mode actuel et fournisseurs, puis changement de mode ; aucun avertissement sur l'effet d'un changement de mode sur les ordres en attente (AUD-01). Note : 8 / 8 / 8 / 8 / 8.
- **Problèmes** : **Changer le mode exécute les ordres en attente de tous les comptes aux prix du nouveau mode, sans marque** (AUD-01) ; aucun avertissement à l'écran sur cet effet.
- **Gravité** : P0 (AUD-01)
- **Recommandation** : Avertir à l'écran (« N ordres en attente seront évalués aux prix du rejeu ») en attendant la correction de AUD-01.

## `/admin/players`

- **Objectif** : Suivre les joueurs de la Salle des jeux et régler les niveaux.
- **Utilisateurs et rôles** : Administrateur (`game_room:manage`).
- **Actions principales** : Ouvrir ou fermer un niveau pour un joueur, régler un niveau, tester hors classement.
- **Opérationnel (preuves)** : Parcours `game-room-admin.spec.ts` (2).
- **Captures (admin)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Suivi des joueurs » ; réseau calme en 0,6 s à 1 440 px.
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/admin/announcements`

- **Objectif** : Envoyer une annonce à tous ou à un rôle ; historique des envois.
- **Utilisateurs et rôles** : Administrateur (`announcements:send`).
- **Actions principales** : Écrire, choisir le public, envoyer.
- **Opérationnel (preuves)** : Parcours `notifications.spec.ts:91`.
- **Captures (admin)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Annonces de la plateforme » ; réseau calme en 0,6 s à 1 440 px ; 1 phrase(s) d'état vide ou « sans donnée ».
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/admin/results`

- **Objectif** : Consulter les résultats de toutes les simulations et analyses.
- **Utilisateurs et rôles** : Administrateur (`results:read`).
- **Actions principales** : Chercher, filtrer, ouvrir.
- **Opérationnel (preuves)** : Parcours `admin-results.spec.ts:17`.
- **Captures (admin)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Résultats des simulations » ; réseau calme en 0,7 s à 1 440 px.
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/admin/statistics`

- **Objectif** : Utilisateurs actifs, ordres, concours, usage des modules.
- **Utilisateurs et rôles** : Administrateur (`statistics:read`).
- **Actions principales** : Lire la vue d'ensemble, l'Arène, les performances par client.
- **Opérationnel (preuves)** : Parcours `statistics.spec.ts` (3).
- **Captures (admin)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Usage de la plateforme » ; réseau calme en 1,0 s à 1 440 px ; 1 phrase(s) d'état vide ou « sans donnée ».
- **Lecture des captures** : Chiffres d'usage et graphique des ordres ; « Clients réels » compte en fait les comptes de test (AUD-28). Note : 8 / 8 / 8 / 8 / 8.
- **Problèmes** : « Clients réels » = 122 actifs aujourd'hui, 3 232 sur 30 jours : ce sont les comptes de test des parcours (AUD-28) ; les clients synthétiques comptent 115 exécutions faites hors mode réel (AUD-01).
- **Gravité** : P2 (AUD-28)
- **Recommandation** : Population « Tests » séparée ; part des exécutions non réelles signalée.

## `/admin/supervision`

- **Objectif** : Vérifier que chaque service, base et source répond.
- **Utilisateurs et rôles** : Administrateur (`supervision:read`).
- **Actions principales** : Lire, relancer la vérification.
- **Opérationnel (preuves)** : Parcours `supervision.spec.ts` (4) : service en ligne, base en panne, service injoignable distingués.
- **Captures (admin)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Les services répondent-ils ? » ; réseau calme en 0,9 s à 1 440 px.
- **Lecture des captures** : Quatre services et leurs bases, mesures Prometheus, latence p95 du gateway (90 ms) ; clair. Note : 8,5 / 8 / 8 / 8 / 8.
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/admin/audit-log`

- **Objectif** : Lire les opérations importantes, chaînées par hash, et vérifier l'intégrité.
- **Utilisateurs et rôles** : Administrateur (`audit:read`, `audit:verify`).
- **Actions principales** : Filtrer, ouvrir le détail, exporter, vérifier la chaîne.
- **Opérationnel (preuves)** : Parcours `admin-tables.spec.ts:103`, `simulation-settings.spec.ts:190` ; journal utilisé pour reconstituer AUD-01.
- **Captures (admin)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Journal d'audit » ; réseau calme en 0,7 s à 1 440 px ; 1 phrase(s) d'état vide ou « sans donnée ».
- **Lecture des captures** : Vérification d'intégrité en tête, recherche, filtres, registre avec empreintes. Note : 8 / 8 / 8 / 8 / 8.
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/notifications`

- **Objectif** : Relire et filtrer toutes ses notifications.
- **Utilisateurs et rôles** : Tout compte connecté.
- **Actions principales** : Filtrer par type, marquer comme lu.
- **Opérationnel (preuves)** : Parcours `notifications.spec.ts` (4).
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Toutes les notifications » ; réseau calme en 0,6 s à 1 440 px.
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/dali`

- **Objectif** : Poser ses questions au site : réponses tirées du corpus de Floorlight (pages, glossaire, formules, guide, ADR), reformulées par un modèle de langue externe quand il est configuré (en service : Groq, modèles Qwen et GPT-OSS).
- **Utilisateurs et rôles** : Tout compte connecté.
- **Actions principales** : Poser une question (français, anglais, derja), suivre les liens proposés, ranger, renommer, supprimer une conversation.
- **Opérationnel (preuves)** : Parcours `dali.spec.ts` (2) ; évaluation `DaliEvaluationIntegrationTest` (`09` § 2).
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Assistant Dali » ; réseau calme en 0,6 s à 1 440 px.
- **Lecture des captures** : Panneau de conversation pleine largeur et « Ce qu'il sait faire / Ce qu'il ne fait jamais » ; ne dit pas que la question part chez un fournisseur externe (AUD-25). Note : 8 / 8 / 8 / 8 / 8.
- **Problèmes** : Marge nulle de l'évaluation (AUD-08) ; la question est envoyée à un fournisseur externe (Groq) sans que l'écran le dise, seule la mention « Reformulé par un modèle de langue » apparaît (AUD-25) ; 212 conversations dans l'historique du trader de démonstration, créées par des mesures du 15 au 18/11 (AUD-10).
- **Gravité** : P2 (AUD-08)
- **Recommandation** : Voir AUD-08 ; vider l'historique du compte de démonstration (autorisation requise).

## `/profile`

- **Objectif** : Identité, résultats, sécurité (mot de passe, 2FA, sessions), préférences et données personnelles.
- **Utilisateurs et rôles** : Tout compte connecté.
- **Actions principales** : Changer le mot de passe, activer la 2FA, fermer une session, changer de devise, exporter ses données, supprimer son compte.
- **Opérationnel (preuves)** : Parcours `identity.spec.ts` (5), `session-refresh.spec.ts`, `social-login.spec.ts`.
- **Captures (trader)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Mon profil » ; réseau calme en 1,0 s à 1 440 px ; 5 phrase(s) d'état vide ou « sans donnée ».
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/login`

- **Objectif** : Se connecter (mot de passe, 2FA, fournisseurs).
- **Utilisateurs et rôles** : Visiteur.
- **Actions principales** : Se connecter, mot de passe oublié, créer un compte, fournisseurs OIDC.
- **Opérationnel (preuves)** : Parcours `identity.spec.ts:58`, `auth-page.spec.ts`.
- **Captures (visiteur)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Se connecter » ; réseau calme en 0,6 s à 1 440 px ; 1 phrase(s) d'état vide ou « sans donnée ».
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

## `/register`

- **Objectif** : Créer un compte avec vérification de l'adresse.
- **Utilisateurs et rôles** : Visiteur.
- **Actions principales** : S'inscrire, confirmer par e-mail.
- **Opérationnel (preuves)** : Parcours `identity.spec.ts:58`.
- **Captures (visiteur)** : 1440 px : rien à signaler; 1024 px : rien à signaler; 768 px : rien à signaler; 390 px : rien à signaler. h1 « Créer un compte » ; réseau calme en 0,5 s à 1 440 px.
- **Problèmes** : aucun propre à la page
- **Gravité** : Conforme
- **Recommandation** : —

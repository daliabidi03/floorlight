# Benchmark des simulateurs existants — Floorlight (REF-01)

> **Vérification du 26/10/2026.** Chaque adresse du sujet a été testée (code HTTP, DNS, whois, lecture de la page), puis complétée par des recherches quand le site ne répondait pas. Les statuts des sites principaux ont été contre-vérifiés une seconde fois le même jour.
>
> Les adresses mortes ou détournées sont écrites en texte simple, **sans lien cliquable** (l'une d'elles redirige vers un site de paris en ligne).

---

## 1. Synthèse

- Sur les **15 simulateurs recommandés par le sujet**, **4 sont encore des simulateurs actifs** (Boursematch, StockTrak, HowTheMarketWorks, MarketWatch Virtual Stock Exchange), **1 est une coquille sans activité vérifiable** (traderon-line), **1 n'est pas un vrai simulateur de marché** (fun-trades) et **9 ont disparu** (fermés, inaccessibles, à vendre ou détournés).
- Nous proposons **13 alternatives actives en 2026**, dont le **Concours de la Bourse de Tunis** (seul simulateur en dinars sur le marché tunisien) et **SimTrade** (ESSEC, francophone, très pédagogique).
- **Aucun** outil observé ne propose de stress testing bancaire, de finance islamique, d'actuariat ou d'IA expliquée (XAI). C'est le cœur de notre valeur ajoutée.

---

## 2. Les 15 sites du sujet

### En français

| Site | Statut au 26/10/2026 | Ce qui a été observé | Forces | Faiblesses |
|---|---|---|---|---|
| [Boursematch](https://www.boursematch.com/) | ✅ **actif** | « © 2004-2026 », article pédagogique du 15/10/2026. 30 000 € virtuels, actions Euronext, ordres au marché / limite / à seuil, sortie sur objectif ou stop-loss, frais 0,20 %, levier ×3, vente à découvert, limite de 50 % ou 30 % par ligne, classements, forum, copie de portefeuilles, cours. Gratuit. Données « Euronext fin de journée ». | règles réalistes (frais, concentration), communauté, cours en français, source des données affichée | exécution le lendemain sur cours de clôture, actions françaises seulement, aucun indicateur de risque, interface datée |
| `fun-trades.com` | ⚠️ en ligne, **pas un simulateur de marché** | monnaie virtuelle « Pixos » gagnée en visitant des sites sponsorisés ; échange entre joueurs d'« actions de sites web ». Pas de HTTPS. | gratuit, offre et demande entre joueurs visible | aucun actif réel, modèle publicitaire, aucune pédagogie |
| `traderon-line.com` | ⚠️ en ligne, **activité non vérifiable** | page qui charge « Trader Game » ; certificat HTTPS invalide ; traces de création en 2008 ; aucun classement ni date visible | toujours accessible | figé depuis ~2008, aucune fonctionnalité documentée |
| `nettrader.fr` | ❌ **fermé** | la page affiche « NetTrader ferme » ; code source PHP publié sur GitHub (dernier dépôt en 2014) | code source consultable | service arrêté depuis ~2014 |
| `goldenboys.fr` | ❌ **inaccessible** | erreur HTTP 503 répétée ; dernière activité trouvée : concours inter-écoles « Golden Dog » en 2013 | notoriété passée | hors ligne |
| `jeudebourse.com/executable/bourse.pl` | ❌ **inaccessible** | erreur 404 ; la racine du domaine est un répertoire vide | — | le jeu n'existe plus |
| `bourse-academie.com` | ❌ **détourné** | le domaine affiche aujourd'hui un site de paris en ligne (spam) | — | **à ne pas visiter** |

### En anglais

| Site | Statut au 26/10/2026 | Ce qui a été observé | Forces | Faiblesses |
|---|---|---|---|---|
| [StockTrak](https://www.stocktrak.com/) | ✅ **actif** | « © 2008-2026 », +1 000 universités. Actions, ETF, obligations, fonds, options, futures, Forex, crypto sur +50 places. Le professeur règle dates, capital, marge, commissions, limites de position ; devoirs notés automatiquement ; logiciel « University Trading Room » ; +500 leçons ; « AI Wealth Wizard ». Payant (~25 $ par étudiant). | le plus complet en multi-actifs et en outils pour l'enseignant | métriques de risque peu détaillées, pas de VaR ni de stress test visibles, payant, centré États-Unis |
| [HowTheMarketWorks](https://www.howthemarketworks.com/) | ✅ **actif** (groupe Stock-Trak) | gratuit avec publicité : actions US, fonds, ETF, obligations ; concours de classe paramétrables ; 50 leçons gratuites. Affiche « real-time » mais précise un délai d'au moins 15 min. | gratuit, adapté aux classes, pédagogie intégrée | actifs US seulement en gratuit, libellé « temps réel » trompeur, aucun outil de risque ni IA |
| [MarketWatch VSE](https://www.marketwatch.com/games) | ✅ **probablement actif** | site protégé contre les robots (HTTP 401) ; une école américaine l'utilise pour l'année 2026-2027. Gratuit, jeux de classe, marge, vente à découvert et frais réglables, application mobile. | gratuit, création de jeux simple, marque connue | actions US surtout, aucune pédagogie ni outil de risque |
| `virtualtrader.co.uk` | ❌ **inaccessible** | DNS en échec ; le domaine reste enregistré jusqu'en 2027. Historiquement « UK's Largest Investment Game » (actions LSE, ligues). | — | injoignable |
| `vivatrader.com` | ❌ **à vendre** | redirection vers une page de vente GoDaddy | — | le simulateur a disparu |
| `optionshouse.com/virtual` | ❌ **marque absorbée** | OptionsHouse racheté par E*TRADE (2016), lui-même racheté par Morgan Stanley (2020) ; le sous-domaine `www` n'existe plus | — | n'existe plus sous ce nom |
| `weseed.com` | ❌ **fermé** | fermeture le 31/08/2013 ; le DNS pointe vers un équilibreur de charge qui n'existe plus | — | fermé |
| `nobletrading.com/virtual-stock-trading.php` | ❌ **inaccessible** | erreur Cloudflare 1014 sur tout le domaine ; Noble Trading était un courtier américain | — | page virtuelle inexistante |

---

## 3. Alternatives actives en 2026

| Outil | Public | Statut vérifié | Fonctionnalités clés | Point fort | Point faible |
|---|---|---|---|---|---|
| [Concours de la Bourse de Tunis](https://www.tunisbourse-challenge.com/) (BVMT) | grand public, étudiants | ✅ « © 2026 », inscriptions ouvertes ; 4ᵉ édition du 01/10/2026 au 31/05/2027 | 50 000 DT virtuels, actions cotées à la BVMT aux cours réels, prix en dinars, e-learning Investia Academy | **seul simulateur en TND sur le marché tunisien**, institutionnel | actions seulement, types d'ordres non documentés, aucun outil de risque ni IA |
| [SimTrade](https://www.simtrade.fr/) (ESSEC) | écoles, francophone | ✅ « © 2026 », version du 20/08/2026 | scénarios répétables : types d'ordres, teneur de marché, information privilégiée, bulle « Tulipmania », crise de liquidité ; cours et certificats ESSEC | pédagogie directement liée à la pratique (formation des prix) | actions fictives, pas de multi-actifs, pas d'IA ni d'analyse de risque |
| [ABC Bourse — jeu boursier](https://www.abcbourse.com/game/) | grand public, écoles | ✅ jeux privés en cours en 2026-2027 | 100 000 € fictifs, actions françaises, ordres marché / limite / stop, frais 0,20 %, 25 % max par ligne, classements et prix, jeux privés gratuits pour les écoles | gratuit, jeux de classe fermés | actions françaises seulement, aucune analyse, aucune IA |
| [Wall Street Survivor](https://www.wallstreetsurvivor.com/) | débutants | ✅ « © 2008-2026 » | 100 000 $ virtuels, actions, ETF, options, crypto ; mini-cours ; concours dont un « AI Trading Contest » (nov.-déc. 2026) ; « AI Wealth Wizard » (ChatGPT) | pédagogie + pratique, première brique d'IA | IA non expliquée, délai de 15 min, centré États-Unis |
| TradingView Paper Trading | tous | ✅ | actions, Forex, crypto, futures ; ordres marché / limite / stop avec stop-loss et take-profit, trading depuis le graphique | graphiques de référence, multi-actifs | aucune pédagogie, frais et slippage non simulés, aucune analyse de risque |
| [Investopedia Simulator](https://www.investopedia.com/simulator/) | débutants | ✅ **vérifié par inscription** le 26/10/2026 (§6) | 100 000 USD virtuels, actions, options, crypto, jeux et classements | gratuit, très connu, aperçu de l'ordre avant envoi | publicité, aucun indicateur de risque, classement irréaliste (§6) |
| Rotman Interactive Trader (RIT) | universités | ✅ compétition RITC du 18 au 20/02/2027, +40 universités | simulateur de marché piloté par les ordres, « cas de décision » guidés, vitesse réglable, serveur enseignant | **le plus proche d'une vraie salle de marché** | licence payante, client Windows, pas d'IA |
| StockTrak (version universitaire) | universités | ✅ | voir §2 | référence des cours de gestion de portefeuille | payant |
| Bloomberg Market Concepts | étudiants | ✅ | e-learning d'environ 8 h (économie, devises, taux, actions) avec certificat | reconnu par les recruteurs | pas un simulateur ; accès lié au terminal ou payant |
| IBKR Paper Trading | traders avancés | ✅ | 1 000 000 USD fictifs, mêmes outils que le compte réel (TWS, API), multi-actifs mondial | outils professionnels | complexe, aucune pédagogie, exécution sans profondeur de carnet |
| MetaTrader 5 (compte démo) | Forex / CFD | ✅ | compte démo via un courtier, algorithmes MQL5, testeur de stratégies | backtesting et trading algorithmique | orienté CFD, dépend du courtier, aucune pédagogie |
| IG — compte démo | grand public | ✅ | 10 000 € fictifs, +17 000 marchés en CFD, IG Academy | multi-actifs + formation | marge et risque réel non simulés en démo, approche commerciale |
| Zonebourse — portefeuilles virtuels | investisseurs | ⚠️ partiellement (anti-robot) | suivi de portefeuille fictif, screeners, analyses | données riches | outil de suivi, pas de simulation d'exécution, essentiel payant |

À signaler aussi, non vérifié en détail : **E-Bourse**, simulateur lancé par la Bourse de Casablanca en 2024 avec TradingView, pour les étudiants ([Le Matin](https://lematin.ma/economie/e-boursema-le-premier-simulateur-de-trading-en-afrique-et-au-moyen-orient/214682/amp)).

---

## 4. Manques communs observés

1. **Aucun stress testing bancaire, aucune finance islamique, aucun actuariat** dans aucun des outils.
2. **IA présente mais jamais expliquée** : quelques assistants (« AI Wealth Wizard », concours IA) sans incertitude, sans version de modèle, sans explication de type SHAP / LIME.
3. **Risque peu pédagogique** : des règles brutes (limite par ligne, levier) mais jamais d'explication du refus ; aucune VaR ni Expected Shortfall visible avec niveau de confiance.
4. **Exécution irréaliste ou opaque** : exécution le lendemain (Boursematch), « temps réel » en fait différé de 15 min (HTMW, Wall Street Survivor), pas de profondeur de carnet (IBKR) ; jamais le même modèle de frais et de slippage entre trading manuel, backtest et agent.
5. **Pédagogie séparée de la pratique** : seuls SimTrade et StockTrak relient vraiment cours et exercices.
6. **Multi-actifs rare chez les francophones** : actions uniquement ; obligations, devises et matières premières seulement chez StockTrak ou les courtiers, sans pédagogie.
7. **Marché tunisien et dinar presque absents** : seul le concours de la BVMT, limité aux actions.
8. **Données peu transparentes** : l'origine et le délai des cotations sont rarement affichés (Boursematch est l'exception).

---

## 5. Ce que Floorlight fera mieux

| Manque observé | Notre réponse | Exigences |
|---|---|---|
| Risque non expliqué | **Feu de risque** avant chaque ordre : score 0-100, VaR et exposition avant → après, 3 raisons en français, bouton « Pourquoi ? » si l'ordre est bloqué ; vue « avant / après » post-trade | RSK-01 à RSK-04 |
| Indicateurs absents | VaR historique, paramétrique et Monte Carlo, ES, Sharpe, Sortino, max drawdown, HHI, duration — chacun avec une bulle « C'est quoi ? » | RSK-02, UI-08 |
| Exécution opaque | **un seul modèle d'exécution** (spread, frais, slippage, exécution partielle) pour le trading manuel, le backtest et l'agent IA, détaillé sur chaque exécution | TRD-02, ANA-03, IA-AGT-01 |
| IA boîte noire | chaque prédiction affiche un intervalle d'incertitude, la version du modèle, une explication SHAP / LIME en une phrase, et une comparaison à une référence simple | IA-*, XAI-* |
| Pas de stress testing | **stress testing IA** de banques conventionnelles et islamiques, scénarios générés, questions XAI (« Pourquoi cette banque est-elle plus vulnérable ? ») | ST-*, XAI-ST-* |
| Pas d'actuariat | tarification (GLM, gradient boosting), marges, probabilité de sinistre, provisionnement (Chain-Ladder, Mack, Bornhuetter-Ferguson) | ACT-* |
| Pédagogie séparée | chaque mécanisme du simulateur renvoie à sa leçon, chaque leçon à un exercice corrigé automatiquement dans le simulateur ; interface guidée et glossaire central | CTX-03, FOR-01, FOR-03, EXT-08 |
| Classement au rendement brut | concours classés **ajusté au risque** (Sharpe, Sortino) | FOR-06 |
| Actions seulement | 4 classes d'actifs, plusieurs places, devises de référence et conversions tracées | TRD-01, TRD-04 |
| Marché tunisien absent | TUNINDEX, valeurs de la BVMT, paires en TND | EXT-04 |
| Données opaques | badge « Simulé » / « Synthétique » / « Réel différé » partout, source et date affichées | règle d'or 6, UI-06 |
| Confiance d'un client professionnel | journal d'audit chaîné par hash, vérifiable par l'administrateur | SEC-07, EXT-07 |

### Bonnes idées à reprendre

- **StockTrak** : réglages fins du concours par l'enseignant (capital, commissions, limites) et devoirs notés automatiquement → rôle `INSTRUCTOR`, concours (FOR-06), exercices (FOR-03).
- **SimTrade** : scénarios de microstructure (teneur de marché, bulle, crise de liquidité) répétables → scénarios de marché (FOR-05).
- **Boursematch** : limites de concentration par ligne et frais réalistes, affichés dans les règles → limites de risque (RSK-03).
- **ABC Bourse** : jeux privés gratuits pour une classe → concours privés.
- **TradingView** : passer un ordre depuis le graphique → amélioration possible de l'écran Trader.
- **RIT** : vitesse du marché réglable par l'enseignant → vitesse du rejeu (CLAUDE.md §5, ADM-06).

---

## 6. Inscription sur un simulateur actif : Investopedia Simulator (REF-01)

Le sujet demande de « s'inscrire à l'un des simulateurs ». Inscription réalisée le **26/10/2026** sur [Investopedia Simulator](https://www.investopedia.com/simulator/), dans le jeu public « Investopedia Trading Game » (100 000 USD virtuels au départ). Les 3 captures sont dans [`docs/captures/ref-01/`](captures/ref-01/README.md).

### 6.1 Parcours réalisé

1. Création du compte et arrivée sur **Portfolio** : vue d'ensemble du compte neuf (capture 01).
2. **Trade › Stocks** : achat **au marché** de **10 AAPL**, aperçu de l'ordre puis envoi (capture 02). Le marché américain était fermé : l'ordre est resté **en attente d'exécution** jusqu'à l'ouverture.
3. **Games › Leaderboard** : classement général du jeu (capture 03).

### 6.2 Ce qu'on observe

| Écran | Fonctionnalités | Ergonomie |
|---|---|---|
| **Portfolio** (01) | valeur du compte, variation du jour (montant et %), rendement annuel, pouvoir d'achat, liquidités ; graphique de performance 1 semaine → 1 an, comparaison facultative au S&P 500, affichage en $ ou en % ; rang du joueur et meilleur joueur ; choix du jeu en haut à droite ; bascule Actions / Crypto | une bulle ⓘ à côté de chaque indicateur ; graphique vide remplacé par un message clair (« mis à jour chaque jour à partir de demain ») ; bannière publicitaire en haut de page ; bouton flottant « Get Started » qui masque une partie du contenu (« TOP PLAYER ») |
| **Trade › Stocks** (02) | fiche de l'action (cours 343,91 USD, variation −3,81 USD soit −1,10 %, volume, plus haut / plus bas du jour et sur 52 semaines, cours acheteur / vendeur), graphique TradingView du jour ; formulaire Action / Quantité avec « Show Max » ; sous-onglets Options et Order Status ; **aperçu avant envoi** : type, validité « Day Only », prix estimé, commission, total estimé (343,91 × 10 = 3 439,10 USD) | bandeau « Market is closed. Opens in 5hr, 35min » avec compte à rebours ; heure du cours dans le fuseau de l'utilisateur (« as of 00:59 GMT+1 ») ; deux boutons explicites « Change order » / « Submit order » |
| **Games › Leaderboard** (03) | classement : rang, pseudo, valeur du compte, variation du jour, variation totale ; sous-onglets Mes jeux, Rejoindre, Créer un jeu | chiffres alignés à droite ; hausse en vert avec ↑, baisse en rouge avec ↓, zéro neutre avec « — » (la couleur n'est jamais seule) |

### 6.3 Points forts (à reprendre)

- **Aperçu de l'ordre avant envoi** avec le total estimé : l'utilisateur voit ce qu'il engage avant de confirmer.
- **État du marché visible au moment de l'ordre** (« fermé, ouvre dans 5 h 35 ») : c'est notre horloge de séance (docs/02 §4).
- **Bulle ⓘ sur chaque indicateur** : même principe que notre `InfoBubble`.
- **États vides expliqués** au lieu d'un graphique vide.
- **Comparaison à un indice de référence** (S&P 500) sur la courbe de performance.
- **Couleur doublée d'une flèche** dans le classement, lisible par les daltoniens.
- **Création de jeux privés**, utile pour une classe.

### 6.4 Points faibles

1. **Aucun indicateur de risque**, ni dans le portefeuille (pas de volatilité, VaR, drawdown) ni avant l'ordre (pas d'exposition, de concentration, d'alerte).
2. **Exécution irréaliste** : le prix estimé est le dernier cours de clôture (pas le cours vendeur), commission à 0,00 USD, ni spread ni slippage. Un ordre au marché passé hors séance sera exécuté au cours d'ouverture, qui peut être très différent du prix estimé, **sans aucun avertissement**.
3. **Classement sans valeur pédagogique** : le premier joueur affiche **181 706 milliards USD** à partir de 100 000 USD, soit +181 706 378 984 %. Le simulateur n'impose visiblement aucune limite réaliste (liquidité, taille des positions), et le classement se fait au **rendement brut**, sans tenir compte du risque.
4. **Retour différé** : la performance et le rang ne sont mis à jour qu'**une fois par jour**. Après un premier ordre, rien ne bouge.
5. **Peu de classes d'actifs** : actions, options et crypto ; ni obligations, ni matières premières, ni devises.
6. **Publicité** en haut de chaque page, à l'endroit le plus visible.
7. **Anglais et USD uniquement**, formats américains ; aucune devise de référence au choix.
8. **Incohérence** : une variation nulle s'affiche en vert avec un « + » sur le portefeuille, mais en neutre avec « — » dans le classement.
9. **Pédagogie séparée de la pratique** : le contenu d'Investopedia (articles, « Answers ») n'est pas relié aux actions faites dans le simulateur.

### 6.5 Ce que Floorlight fera mieux

| Constat chez Investopedia | Réponse de Floorlight | Exigences |
|---|---|---|
| Aucun risque visible avant l'ordre | **feu de risque** dans le ticket d'ordre (exposition, concentration, VaR avant → après, raisons en français), ordre bloqué ou averti selon les limites | RSK-01, RSK-03 |
| Aucun indicateur de risque du portefeuille | VaR 95 % à 1 jour, ES, volatilité, Sharpe, Sortino, max drawdown, HHI, chacun avec sa bulle « C'est quoi ? » ; vue avant / après chaque transaction | RSK-02, RSK-04, UI-08 |
| Prix estimé = dernier cours, 0 frais, 0 slippage | **modèle d'exécution unique** (spread, frais, slippage selon la taille et la liquidité, exécution partielle) ; l'aperçu de l'ordre montre ces coûts et le total estimé | TRD-02 |
| Ordre au marché hors séance sans avertissement | ticket d'ordre qui signale « marché fermé : exécution à l'ouverture, prix incertain » et propose un ordre à cours limité | TRD-01, TRD-02 |
| Classement absurde au rendement brut | concours classés **ajusté au risque** (Sharpe, Sortino), avec des limites de position et de liquidité réalistes : un gain de 180 000 milliards devient impossible | FOR-06, RSK-03, TRD-02 |
| Performance et rang mis à jour une fois par jour | prix et portefeuille en temps réel (WebSocket), P&L latent à chaque tick, classement recalculé à chaque exécution | UI-03, UI-05, NFR-01 |
| Actions, options, crypto | 4 classes d'actifs (actions, obligations, matières premières, devises) et plusieurs places, dont la Bourse de Tunis | TRD-01, EXT-04 |
| Anglais, USD | interface en français, formats `fr-FR`, devise de référence au choix (USD, EUR, TND), conversions tracées | TRD-04, CLAUDE.md §3 |
| Publicité, bouton flottant qui masque le contenu | aucune publicité ; aucune superposition sur les données | UI-01, docs/02 §10 |
| Zéro affiché comme un gain | règle unique, déjà en place : une variation nulle s'affiche « 0,0 % », sans signe, avec un tiret et en couleur neutre (`formatPercent`, `KpiCard`, testés) | UI-01, NFR-02 |
| Contenu pédagogique séparé du simulateur | chaque bulle renvoie à sa leçon, chaque leçon à un exercice corrigé dans le simulateur ; interface guidée et glossaire central | CTX-03, FOR-01, FOR-03, EXT-08 |
| Données sans origine affichée | badge « Simulé » / « Rejeu » / « Réel différé » et source sur chaque cotation | règle d'or 6, UI-06 |

### Pour aller plus loin (facultatif)

Les simulateurs actifs du §3 qui complètent le mieux Investopedia : le **Concours de la Bourse de Tunis** (marché tunisien, TND, ouvert jusqu'au 31/05/2027), **Boursematch** (francophone, de la liste du sujet) et **SimTrade** (référence pédagogique francophone).

---

## 7. Sources

- Contrôles directs (HTTP, DNS, whois) des 15 domaines, le 26/10/2026.
- NetTrader : page d'accueil et dépôt `github.com/nicolas-f/nettrader`.
- WeSeed : page HowTheMarketWorks sur la fermeture, article Wikipedia « WeSeed ».
- OptionsHouse : communiqué E*TRADE de 2016 et rapport annuel 2020 de Morgan Stanley (sec.gov).
- MarketWatch : article de The Howard School du 26/08/2026 (« MarketWatch Stock Challenge »).
- Bourse de Tunis : [tunisbourse-challenge.com](https://www.tunisbourse-challenge.com/), [page Bourse Challenge de la BVMT](https://www.tunis-stockexchange.com/bourse-challenge), La Presse du 26/09/2026.
- Simulateurs : pages de règlement et de présentation de Boursematch, ABC Bourse, SimTrade, StockTrak, HowTheMarketWorks, Wall Street Survivor, TradingView, IG, MetaTrader 5, RITC (Rotman).
- Investopedia Simulator : inscription et captures du 26-27/10/2026 (§6).
- Bloomberg Market Concepts, IBKR et Zonebourse : comparatifs 2026, guides de bibliothèques universitaires et documentation officielle (les sites bloquent l'accès automatisé).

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
| Investopedia Stock Simulator | débutants | ⚠️ site fermé aux robots, vérifié par des comparatifs 2026 | 100 000 $ virtuels, actions, ETF, options, jeux et classements | gratuit, très connu | pas d'outils enseignant, publicité, peu d'actifs hors US |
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
| Pédagogie séparée | chaque mécanisme du simulateur renvoie à sa leçon, chaque leçon à un exercice corrigé automatiquement dans le simulateur ; Mode Découverte / Mode Pro | CTX-03, FOR-01, FOR-03, EXT-08 |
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

## 6. Inscription recommandée pour l'équipe (REF-01)

Le sujet demande de « s'inscrire à l'un des simulateurs ». Proposition : chaque membre s'inscrit à **un simulateur actif différent** et note ses observations (captures dans `docs/benchmark/`).

| Simulateur | Pourquoi |
|---|---|
| Concours de la Bourse de Tunis | marché tunisien, TND, concours ouvert jusqu'au 31/05/2027 |
| Boursematch | simulateur francophone de la liste du sujet encore actif |
| HowTheMarketWorks | simulateur anglophone de la liste du sujet, gratuit, concours de classe |
| SimTrade (démo) | référence pédagogique francophone |

---

## 7. Sources

- Contrôles directs (HTTP, DNS, whois) des 15 domaines, le 26/10/2026.
- NetTrader : page d'accueil et dépôt `github.com/nicolas-f/nettrader`.
- WeSeed : page HowTheMarketWorks sur la fermeture, article Wikipedia « WeSeed ».
- OptionsHouse : communiqué E*TRADE de 2016 et rapport annuel 2020 de Morgan Stanley (sec.gov).
- MarketWatch : article de The Howard School du 26/08/2026 (« MarketWatch Stock Challenge »).
- Bourse de Tunis : [tunisbourse-challenge.com](https://www.tunisbourse-challenge.com/), [page Bourse Challenge de la BVMT](https://www.tunis-stockexchange.com/bourse-challenge), La Presse du 26/09/2026.
- Simulateurs : pages de règlement et de présentation de Boursematch, ABC Bourse, SimTrade, StockTrak, HowTheMarketWorks, Wall Street Survivor, TradingView, IG, MetaTrader 5, RITC (Rotman).
- Investopedia, Bloomberg Market Concepts, IBKR et Zonebourse : comparatifs 2026, guides de bibliothèques universitaires et documentation officielle (les sites bloquent l'accès automatisé).

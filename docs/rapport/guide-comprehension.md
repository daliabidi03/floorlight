# Floorlight — Guide de compréhension

**Pour la soutenance.** Ce guide raconte tout le projet, du premier jour au dernier, en phrases courtes. Chaque fait vient du dépôt (code, base, documents) ; la colonne « D'où ça vient » donne le fichier, l'ADR ou le lien officiel. État au 09/11/2026.

> Comment le lire : une ligne = une idée. Les mots techniques sont expliqués au §11. Les ADR sont les décisions écrites, dans [`docs/decisions/`](../decisions/).

## Sommaire

1. Le projet en une page · 2. Comment c'est construit · 3. D'où viennent les données · 4. Chaque écran, rôle par rôle · 5. L'IA, modèle par modèle · 6. Les formules clés · 7. Sécurité, tests et qualité · 8. La chronologie · 9. Les limites honnêtes · 10. Les 25 questions probables du jury · 11. Glossaire

## 1. Le projet en une page

| Question | Réponse | D'où ça vient |
|---|---|---|
| C'est quoi ? | Une plateforme web qui reproduit une salle de marché pour apprendre : trading virtuel, risque, formation, IA, stress testing bancaire, actuariat. | [sujet officiel](../00-cahier-des-charges-original.pdf) |
| Pourquoi « Floorlight » ? | « La lumière du *trading floor* » : rendre visible ce qui se passe dans une salle de marché. | [`CLAUDE.md`](../../CLAUDE.md) §1 |
| Pour qui ? | Étudiants et débutants (rôle TRADER), formateurs (INSTRUCTOR), analystes (ANALYST), administrateurs (ADMIN). | [`Role.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/identity/domain/Role.java) |
| Ce qu'on y fait | Suivre 1 105 instruments, passer des ordres avec de l'argent virtuel, voir son risque, tester des stratégies, apprendre, jouer, stresser des banques, tarifer une assurance. | §4 |
| Le cadre | Projet intégré ESPRIT, option Fintech, 2026-2027, projet individuel, coût 0 €. | [`docs/planning.md`](../planning.md) |
| Trois principes | Données honnêtes (chaque chiffre dit sa nature) · exactitude financière (décimaux exacts, formules testées) · rien sans preuve (tests et parcours réels). | [`CLAUDE.md`](../../CLAUDE.md) §2 |

**Chiffres clés** (relevés dans la base et le dépôt le 09/11/2026) :

| Mesure | Valeur | D'où ça vient |
|---|---|---|
| Instruments au catalogue | 1 105 (actions, obligations, matières premières, devises, indices) | table `market.instruments` |
| Places boursières au registre | 164 | table `market.place_registry`, [ADR-043](../decisions/ADR-043-places-du-monde.md) |
| Sources de données citées | 44, dont 22 officielles | table `market.data_sources` |
| Exigences numérotées | 199 (dont 11 nouvelles le 09/11/2026) | [`docs/01`](../01-cahier-des-charges.md), [matrice](../matrice-tracabilite.md) |
| Formules documentées et testées | 190 fiches | [`docs/formules.md`](../formules.md) |
| Décisions écrites (ADR) | 49 au 08/11/2026 | [`docs/decisions/`](../decisions/) |
| Tests automatisés | 4 778 (dont 343 parcours de bout en bout) | [rapport §13](rapport-technique.md) |
| Services Docker | 19 | [`docker-compose.yml`](../../docker-compose.yml) |
| Tables en base | 111 : core 42, market 42, ai 15, risklab 12 | catalogue PostgreSQL |
| Historique | 452 commits depuis le 26/10/2026 | `git log` |

## 2. Comment c'est construit

![Architecture : les conteneurs et leurs liens](diagrammes/c4-niveau-2.svg)

**Chaque service en une ligne** ([ADR-002](../decisions/ADR-002-architecture.md)) :

| Service | Ce qu'il fait |
|---|---|
| `web` | Nginx : sert l'interface React en HTTPS, ajoute les en-têtes de sécurité. |
| `gateway` | Seule porte d'entrée : vérifie le jeton, limite le débit, route vers le bon service. |
| `core-api` (Java) | Comptes, rôles, ordres, portefeuilles, risque, formation, Arène, administration, audit, temps réel. |
| `market-engine` (Python) | Catalogue, prix, bougies, indicateurs, modèle d'exécution, backtests, actualités, Salle des jeux. |
| `market-feed`, `news-feed`, `official-data`, `market-jobs` | Processus de fond de market-engine : fil des prix, flux RSS, données officielles, calculs longs. |
| `ai-service` + `ai-jobs` (Python) | Prédiction, sentiment, score des actifs, agent de trading, explications ; `ai-jobs` entraîne. |
| `risk-lab` + `risk-jobs` (Python) | Stress testing bancaire et actuariat ; `risk-jobs` fait les calculs longs. |
| `postgres`, `redis` | Base de données (un schéma par service) ; prix en direct, débit, événements des jobs. |
| `mlflow`, `prometheus`, `grafana` | Suivi des modèles d'IA ; métriques ; tableaux de supervision. |
| `mailpit`, `backup` | Boîte e-mail de test en local ; sauvegarde quotidienne de la base. |

**Chaque technologie et pourquoi** ([ADR-001](../decisions/ADR-001-stack.md)) :

| Technologie | Pourquoi ce choix |
|---|---|
| React + TypeScript strict + Vite | Interface typée : une erreur de type casse la construction, pas l'écran de l'utilisateur. |
| TanStack Query · Zustand · zod | Cache et rechargement des données automatiques ; petit état global ; validation des formulaires. |
| Tailwind CSS · Radix UI · Lucide | Couleurs en variables (thèmes sombre et clair) ; composants accessibles au clavier ; icônes. |
| Lightweight Charts · ECharts | Le standard des bougies de trading ; graphiques d'analyse (XAI, stress tests). |
| orval | Client de l'API **généré** depuis OpenAPI : l'interface et l'API ne peuvent pas diverger. |
| Java 21 · Spring Boot 4.1 · Spring Modulith | Transactions fortes pour l'argent, sécurité mûre, modules aux frontières vérifiées par des tests. |
| Spring Cloud Gateway | Routage, vérification du jeton et limitation du débit à un seul endroit. |
| Python 3.14 · FastAPI · uv | L'écosystème du calcul et de l'IA ; API rapide à écrire ; dépendances figées. |
| NumPy · pandas · statsmodels · scikit-learn · XGBoost · PyTorch | Les bibliothèques de référence pour la finance quantitative et l'apprentissage. |
| SHAP · LIME | Les deux méthodes d'explication demandées par le sujet (XAI). |
| Gymnasium · Stable-Baselines3 | Environnement et algorithmes (PPO, DQN) standards de l'apprentissage par renforcement. |
| Transformers (FinBERT) · chainladder | Sentiment financier en anglais ; triangles de provisionnement publiés. |
| PostgreSQL 18 · Redis 8 | Base robuste, partitionnement natif ; diffusion des prix très rapide. |
| MLflow | Garde chaque entraînement, ses paramètres, sa graine et ses mesures : « gérer et comparer les modèles ». |
| Docker Compose · Taskfile | Toute la plateforme démarre en une commande (`task up`), sur n'importe quel poste. |
| JUnit · Testcontainers · pytest · Vitest · Playwright · axe-core | Tests sur de vraies bases et dans un vrai navigateur, accessibilité comprise. |

**Les règles qui tiennent l'ensemble** :

| Règle | Pourquoi | D'où ça vient |
|---|---|---|
| Le navigateur ne parle qu'au gateway | Une seule porte à protéger ; `/internal/**` n'est jamais exposé. | [ADR-002](../decisions/ADR-002-architecture.md) D2 |
| Un schéma par service, aucune jointure entre schémas | Chaque service possède ses données. | [ADR-018](../decisions/ADR-018-base-de-donnees.md) |
| Argent : liquidités, exécution et position dans la même transaction | Jamais d'argent perdu ou créé par une panne. | [ADR-002](../decisions/ADR-002-architecture.md) D6 |
| Un seul modèle d'exécution (fourchette, glissement, frais) | Le backtest et l'agent IA paient les mêmes coûts que le trading manuel. | [`libs/execution-model`](../../libs/execution-model/) |
| Calculs longs en jobs (`202` + numéro de job) | Une requête ne bloque jamais ; un worker prend le job avec `FOR UPDATE SKIP LOCKED`. | [ADR-002](../decisions/ADR-002-architecture.md) D8 |
| Prix en temps réel : Redis puis WebSocket | market-feed publie, core-api déclenche les ordres en attente et pousse au navigateur. | [rapport §6.3](rapport-technique.md) |

## 3. D'où viennent les données

**Les natures, toujours affichées par un badge** ([ADR-034](../decisions/ADR-034-valeurs-de-marche.md), [`DataBadge.tsx`](../../apps/web/src/shared/ui/DataBadge.tsx)) :

| Badge | Ce qu'il veut dire |
|---|---|
| Statistique officielle | Publiée par l'institution elle-même (BCT, Trésor américain, BCE…), avec lien et date. |
| Réel différé | Cotation d'un fournisseur public nommé (Yahoo Finance), avec son retard. |
| Calculé | Calculé à partir d'une donnée officielle (prix d'une obligation sur la courbe officielle). |
| Historique réel | Vrais cours passés, lus dans l'historique. |
| Rejeu | Historique réel rejoué à vitesse choisie. |
| Simulé | Produit par un modèle mathématique, jamais présenté comme réel. |
| Synthétique | Données fabriquées pour un test ou un modèle (banques A, B, C). |
| Fictif | Monde inventé (Valmont, Nuvola) : seul le mécanisme est vrai. |
| Exemple · Démonstration | Portefeuille ou compte créé par `task seed`, pour montrer l'écran. |

**Les sources** :

| Source | Ce qu'elle donne | Nature | Lien |
|---|---|---|---|
| Yahoo Finance | Cotations des actions, indices, matières premières, devises ; historique journalier depuis 2007 | Réel différé (jamais montré aux visiteurs) | finance.yahoo.com |
| Banque centrale de Tunisie | Cours du dinar, taux directeur ; bilans des banques (rapport de supervision 2024) | Officielle | bct.gov.tn |
| U.S. Treasury · BCE · Bundesbank | Courbes des taux | Officielle ; prix des obligations : calculé | home.treasury.gov · ecb.europa.eu · bundesbank.de |
| Fed de New York · Banque mondiale · INS · EIA | Taux des fonds fédéraux, PIB, chômage, inflation, stocks de pétrole | Officielle | newyorkfed.org · worldbank.org · ins.tn · eia.gov |
| SEC EDGAR · filings.xbrl.org | Comptes publiés des sociétés | Officielle (comptes publiés) | sec.gov |
| Flux RSS (BCE, Fed, BBC, FT…) | Titres, dates, liens ; jamais le texte | Réel | voir la page Sources |
| ISO 10383 · WFE · exchange_calendars | Places boursières, MIC, horaires, jours fériés | Officielle | iso20022.org · world-exchanges.org |
| FDIC | 400 banques américaines, 2001 à 2025 (sensibilités du stress test) | Officielle | fdic.gov |
| freMTPL2 | 100 000 contrats d'assurance auto français (échantillon) | Jeu public | [ADR-038](../decisions/ADR-038-actuariat.md) |
| Financial PhraseBank · FinBERT | Phrases annotées ; modèle de sentiment | Jeu public (non commercial) | [ADR-020](../decisions/ADR-020-jeux-de-donnees-de-l-ia.md) |
| Modèles GBM, Merton, Ornstein-Uhlenbeck | Prix de la Bourse de Tunis (71 valeurs) et de tout instrument sans source | Simulé | [ADR-016](../decisions/ADR-016-catalogue-de-500-instruments.md) |

**Les trois modes du moteur**, choisis par l'administrateur et toujours affichés : Simulé · Rejeu historique (×1 à ×1 000) · Réel différé ([`engine_settings.py`](../../services/market-engine/app/domain/engine_settings.py)). En Réel différé, un instrument qui a une source n'a jamais de prix simulé : si la source se tait, son dernier vrai cours reste, avec son heure et la mention « fil interrompu » ([ADR-053](../decisions/ADR-053-prix-reels.md)).

**Combien de valeurs sont réelles ?** Le 10/11/2026 : 93,3 % des 1 105 instruments (12 officielles, 990 différées, 29 calculées) ; les 74 simulés (71 actions et l'indice de la Bourse de Tunis, 2 BTA) n'ont aucune source gratuite et autorisée. Le matin même, avant la correction, 72,6 % seulement : 229 instruments qui avaient une source affichaient un prix simulé. Écran Marchés : la part en haut, et le filtre « Nature de la valeur ». Relevé complet : [`audit-provenance-prix.md`](../audit-provenance-prix.md), refait par `task audit:prices`.

## 4. Chaque écran, rôle par rôle

Droits vérifiés par le serveur à chaque appel ; l'interface ne fait que masquer ([`navigation.ts`](../../apps/web/src/app/navigation.ts), 27 permissions dans `core.permissions`).

### Visiteur (sans compte)

| Écran | Ce qu'on y voit | Ce que ça veut dire | Ce qu'on peut y faire |
|---|---|---|---|
| Accueil `/` | La salle de marché du monde : places ouvertes, instruments cotés, marchés, actualités | La plateforme est vivante, chaque chiffre a sa source | Commencer, voir les marchés |
| Découvrir `/discover` | Le fonctionnement d'une salle de marché, en récit | Ce qu'on apprendra | Lire, s'inscrire |
| Places du monde `/markets/places` | les 62 places qui ont des données (les 164 du registre restent dans l'administration, EXT-66) | Où et quand on cote | Filtrer, ouvrir une place |
| Apprendre · Sources · À propos | Aperçu de l'Académie ; chaque source et sa licence ; le projet | Honnêteté des données | Lire |
| Inscription · Connexion | Écran partagé : le formulaire, une courte vidéo libre (en pause si l'on réduit les animations) | Compte TRADER, e-mail confirmé | Créer un compte, se connecter (aussi avec Google ou Microsoft) |

### TRADER (client)

| Écran | Ce qu'on y voit | Ce que ça veut dire | Ce qu'on peut y faire |
|---|---|---|---|
| Tableau de bord | Valeur du portefeuille, ce qui compte maintenant, liste de suivi, carte de chaleur, calendrier | Où j'en suis en un coup d'œil | Personnaliser la disposition |
| Marchés · Fiche actif | Catalogue filtrable ; onglets Aperçu, Graphique, Technique, Fondamentaux, Actualités et sentiment, Prédiction IA, Données et provenance | Tout sur un actif, avec sa source | Suivre, ouvrir le ticket |
| Trader | Ticket d'ordre : coût estimé et feu de risque **avant** l'envoi | Je sais ce que je paie et ce que je risque | Ordre au marché, limite, stop, stop-limite, protections |
| Portefeuilles · Historique | Positions, P&L réalisé et latent, VaR, ES, limites, alertes, performance contre un indice, recommandations | Mon argent virtuel et son risque | Ouvrir, renommer, réinitialiser, exporter |
| Stratégies · Mes analyses | Backtests de 4 stratégies, constructeur, test face à l'incertitude, stratégie en marche réelle | Une idée se juge sur le passé, sans tricher | Lancer, comparer, garder, exporter en PDF |
| Agent IA | Entraînement PPO ou DQN, décisions expliquées, comparaison aux références | Ce qu'un agent apprend, et ses limites | Entraîner, juger une décision |
| Académie | Parcours, leçons, quiz, évaluations, stratégies avancées, scénarios et crises rejouées | Apprendre en pratiquant | Suivre un parcours, passer un quiz |
| Salle des jeux | 20 niveaux en 5 chapitres, outils du joueur, rapport de fin de niveau | Jouer une crise sans dépasser la perte annoncée | Jouer, consulter les outils |
| Arène | Concours, défis, badges, classements | Le score récompense le rendement **et** la prudence | Participer |
| Profil | Thème, adresse e-mail, 2FA, comptes reliés (Google, Microsoft), préférences de notification, export et suppression | Mes données m'appartiennent | Régler, relier, exporter, supprimer |
| Cloche · Notifications | Le nombre de non lues ; ordres, stops, alertes de prix, calculs, concours, sécurité, annonces, en temps réel | Ce qui vient de se passer, sans chercher | Marquer comme lu, filtrer, ouvrir l'écran concerné |

### INSTRUCTOR (formateur)

| Écran | Ce qu'on y voit | Ce que ça veut dire | Ce qu'on peut y faire |
|---|---|---|---|
| Suivi des apprenants | Progression de chaque élève | Qui avance, qui bloque | Filtrer, ouvrir un élève |
| Contenus pédagogiques | Leçons en brouillon, publiées, archivées | Le formateur écrit l'Académie | Écrire, publier, archiver |
| Scénarios de marché · concours | Scénarios jouables ; concours de l'Arène | Les exercices de la classe | Créer, régler, archiver |

### ANALYST (analyste)

| Écran | Ce qu'on y voit | Ce que ça veut dire | Ce qu'on peut y faire |
|---|---|---|---|
| Stress testing | Banques à tester, scénarios, trajectoires, zones, carte de chaleur, explications | Une banque résiste-t-elle au scénario ? | Lancer, combiner, comparer, exporter en PDF |
| Actuariat | Produits, tarification, marges, sinistralité, provisions, ruine | Un produit d'assurance est-il bien tarifé ? | Tarifer, provisionner, simuler |
| Marchés, Stratégies, Agent IA, Académie | Comme le TRADER, sans ordres ni portefeuilles | Analyser sans trader | Lancer des analyses |

### ADMIN (administrateur)

| Écran | Ce qu'on y voit | Ce que ça veut dire | Ce qu'on peut y faire |
|---|---|---|---|
| Utilisateurs et rôles | Comptes clients et collaborateurs | Qui a accès à quoi | Inviter, changer un rôle, suspendre, actions groupées |
| Données de marché · Paramètres de simulation | Sources, flux RSS, mode du moteur, paramètres des modèles | Ce qui fait bouger les prix | Changer de mode, régler, ajouter un flux |
| Données IA · Modèles IA | Jeux de données, versions des modèles et leurs mesures | Gérer et comparer les modèles | Activer une version, écarter le sentiment |
| Scénarios de stress · Résultats | Scénarios publiés, seuils, résultats de tous | Ce que les analystes ont produit | Publier, archiver, régler les seuils |
| Statistiques · Supervision | Usage de la plateforme ; santé des services | La plateforme est-elle utilisée, répond-elle ? | Lire, exporter |
| Journal d'audit | Chaque action importante, chaînée par empreinte | Preuve qu'aucune trace n'a été modifiée | Filtrer, vérifier la chaîne |
| Suivi des joueurs · Annonces | Leçons, niveaux, score et temps de chaque joueur ; réglages des niveaux ; annonces à tous ou à un rôle | Piloter la Salle des jeux et prévenir les utilisateurs | Ouvrir ou fermer un niveau, remettre à zéro, régler, annoncer |

**Les écrans principaux** (09/11/2026, plateforme réelle) :

<table>
<tr><td><img src="captures/guide/01-accueil.jpg" alt="Accueil"><br>1. Accueil (visiteur)</td><td><img src="captures/guide/02-tableau-de-bord.jpg" alt="Tableau de bord"><br>2. Tableau de bord (TRADER)</td></tr>
<tr><td><img src="captures/guide/03-marches.jpg" alt="Marchés"><br>3. Marchés</td><td><img src="captures/guide/04-ordre.jpg" alt="Ticket d'ordre"><br>4. Ticket d'ordre : coût avant l'envoi</td></tr>
<tr><td><img src="captures/guide/05-portefeuille.jpg" alt="Portefeuille"><br>5. Portefeuille d'exemple</td><td><img src="captures/guide/06-prediction-ia.jpg" alt="Prédiction IA"><br>6. Prédiction IA face à la référence</td></tr>
<tr><td><img src="captures/guide/07-salle-des-jeux.jpg" alt="Salle des jeux"><br>7. Salle des jeux</td><td><img src="captures/guide/08-stress-testing.jpg" alt="Stress testing"><br>8. Stress testing (ANALYST)</td></tr>
<tr><td><img src="captures/guide/09-actuariat.jpg" alt="Provisions"><br>9. Actuariat : triangle de provisions</td><td><img src="captures/guide/10-journal-d-audit.jpg" alt="Journal d'audit"><br>10. Journal d'audit (ADMIN)</td></tr>
</table>

### Dali, l'assistant du site (tous les rôles connectés)

L'icône « Demander à Dali », dans la barre du haut, ouvre une conversation. Dali cherche la question dans nos contenus : les pages et leur objectif, le glossaire, les leçons, les fiches des formules, les décisions et les fiches des jeux de données. Il rend le passage qui répond, toujours avec sa source (le lien de la page ou le nom du document), dit quand il ne sait pas, refuse tout conseil en investissement et ne lit que ce que les droits du compte ouvrent. Il ne génère aucun texte : il ne peut rien inventer, et il ne coûte rien ([ADR-062](../decisions/ADR-062-dali-assistant-du-site.md)).

## 5. L'IA, modèle par modèle

Règles communes ([`CLAUDE.md`](../../CLAUDE.md) §10, [ADR-028](../decisions/ADR-028-ia-des-marches.md)) : chaque modèle est comparé à une **référence simple** ; jamais de mélange aléatoire des dates ; graine fixée ; chaque entraînement est dans **MLflow** (`http://localhost:5050`) ; chaque prédiction affiche son incertitude, sa date, sa version, son explication et « Simulation éducative — pas un conseil en investissement ».

### 5.1 Prédiction de tendance

| Point | Ce qu'il faut savoir |
|---|---|
| À quoi il sert | Prévoir le rendement des 5 prochaines séances d'un actif, avec un intervalle. |
| Données | Clôtures quotidiennes réelles (Yahoo Finance) d'environ 5 ans, par exemple AAPL du 28/10/2021 au 04/11/2026 ; 6 actifs ont un modèle actif (AAPL, NVDA, KO, TTE, EURUSD, or). |
| Préparation | Rendements passés (1, 5, 20 séances), volatilité, RSI, écarts aux moyennes mobiles, volume relatif ; s'arrête à la dernière journée finie. |
| Méthode | Quatre candidats : référence naïve, ARIMA, XGBoost, LSTM (petit réseau). Le modèle appris à la plus petite erreur est affiché. |
| Contre la triche | Walk-forward : 252 séances au moins pour apprendre, réapprentissage toutes les 63 séances, 5 séances de purge entre apprentissage et test ; un test vérifie qu'aucune variable ne lit l'avenir. |
| Référence | Naïve : la dérive moyenne récente. |
| Résultat honnête | AAPL, 885 prévisions hors échantillon : erreur moyenne 2,833 % (naïf), 2,831 % (ARIMA), 2,999 % (XGBoost), 3,699 % (LSTM) ; bonne direction environ 50 %. Personne ne bat vraiment le hasard : attendu sur un marché presque efficient. |
| XAI | SHAP pour chaque prévision, LIME en contrôle ; importance globale. |
| Où le voir | Fiche actif › Prédiction IA ; « Modèles IA » (admin) ; MLflow. Source : table `ai.trend_models`. |

### 5.2 Sentiment des actualités

| Point | Ce qu'il faut savoir |
|---|---|
| À quoi il sert | Dire si un titre d'actualité est positif, neutre ou négatif, puis l'humeur d'un actif et du marché. |
| Données | 4 512 titres notés (3 670 en anglais, 842 en français), titres seulement ; Financial PhraseBank (4 836 phrases, traduites en français). |
| Méthode | Anglais : FinBERT (réseau pré-entraîné). Français : TF-IDF puis régression logistique. Score = probabilité positive − probabilité négative, de −1 à +1. |
| Contre la triche | Comme variable de prédiction, une séance ne lit que les titres des 7 jours d'avant, jour même exclu. |
| Référence | La classe majoritaire. |
| Résultat honnête | FinBERT 87,4 % de justesse contre 60,4 % (mesure optimiste : il a appris sur ce jeu, l'écran le dit) ; français 75,3 % contre 59,4 % en validation croisée à 5 plis. Ajouté à la prédiction, le sentiment n'apporte encore rien de mesurable (deux mois de titres contre cinq ans de prix). |
| XAI | SHAP sur les mots, LIME sur le texte. |
| Où le voir | Fiche actif › Actualités et sentiment ; table `ai.sentiment_runs`. |

### 5.3 Score des actifs

| Point | Ce qu'il faut savoir |
|---|---|
| À quoi il sert | Noter de 0 à 100 le risque et la performance attendue d'un actif sur 20 séances. |
| Données | Panier de 23 instruments (actions, devises, matières premières), du 28/10/2021 au 05/11/2026. |
| Méthode | Deux XGBoost communs (risque, rendement) ; la note est le rang dans le panier. |
| Contre la triche | Purge de 30 jours entre apprentissage et test ; test sur 15 718 prévisions. |
| Résultat honnête | Le risque bat sa référence (erreur 0,076 contre 0,085). Le rendement ne la bat pas (0,0556 contre 0,0550) : l'écran le dit. |
| XAI · Où le voir | SHAP exact, LIME · fiche actif ; table `ai.asset_score_models`. |

### 5.4 Régimes et anomalies

| Point | Ce qu'il faut savoir |
|---|---|
| À quoi il sert | Dire si le marché monte, baisse, est calme ou agité, et repérer les séances inhabituelles. |
| Méthode | Régime par règles (moyenne de 50 séances, volatilité de 20). Anomalies : z-score sur 60 séances (référence) et Isolation Forest (252 séances, refait toutes les 63). |
| Contre la triche | Pas de modèle à états cachés : il réécrirait le passé. Une règle ne change jamais un jour passé. |
| Résultat · XAI · Où | L'écran compte les séances signalées par chacun et celles en commun · SHAP exact, LIME · repères orange sur le graphique. |

### 5.5 Recommandations de portefeuille

| Point | Ce qu'il faut savoir |
|---|---|
| Méthode | Parité de risque (chaque ligne apporte le même risque) et Markowitz (rendement attendu du score des actifs), covariance Ledoit-Wolf sur un an, 40 % au plus par ligne, aversion au risque de 4. |
| Référence | La répartition actuelle et des parts égales. |
| Contre la triche | Test sur le passé mois par mois ; Markowitz en est exclu, car son modèle a déjà vu ces séances. |
| XAI · Où | Décomposition d'Euler (part de risque de chaque ligne) · page du portefeuille ; application en deux temps, après confirmation. |

### 5.6 Agent de trading (renforcement)

| Point | Ce qu'il faut savoir |
|---|---|
| À quoi il sert | Un agent apprend seul quand acheter, garder ou vendre. |
| Données | Exemple KO : apprentissage du 12/01/2022 au 05/11/2025, test du 06/11/2025 au 06/11/2026. |
| Méthode | Environnement Gymnasium ; PPO ou DQN (Stable-Baselines3), 40 000 pas, réseau 32 × 32 ; récompense = rendement − baisse maximale ; coûts du modèle d'exécution unique. |
| Contre la triche | Une seule année de test, strictement après l'apprentissage ; un test vérifie qu'une séance future ne change aucune décision passée. |
| Références | Achat conservé ; croisement de moyennes (20, 50). |
| Résultat honnête | KO, PPO : +22,90 % contre +38,35 % (achat conservé) et +16,51 % (croisement). L'agent fait moins bien que garder l'action : l'écran le dit. |
| XAI · Où | SHAP et LIME sur la confiance de chaque décision · écran Agent IA ; table `ai.agent_runs`. |

### 5.7 Stress testing bancaire (risk-lab)

| Point | Ce qu'il faut savoir |
|---|---|
| À quoi il sert | Projeter la solvabilité d'une banque sous un scénario (récession, hausse des taux, crise rejouée). |
| Données | Panel BCT 2024 : 3 banques islamiques, 19 conventionnelles en agrégat, 6 banques fictives (A, B, C) ; sensibilités apprises sur 400 banques américaines de la FDIC, 2001 à 2025. |
| Méthode | Chaîne de calcul : créances classées, pertes de crédit et de marché, marge, liquidité, solvabilité. Monte Carlo (2 000 années, Cholesky), test inversé. |
| Comparaison | Régression, forêt aléatoire, réseau de neurones, face à « rien ne change » ; appris jusqu'en 2006, testés sur 2007-2010. |
| Résultat honnête | Créances classées : RMSE 2,29 (référence), 2,31 (régression), 2,36 (forêt), 2,68 (réseau) : aucun ne bat la référence. La chaîne garde la régression : un choc plus fort ne peut jamais améliorer une banque. |
| XAI · Où | Valeur de Shapley exacte (chocs, postes du bilan) · Stress testing ; [ADR-037](../decisions/ADR-037-stress-testing-bancaire.md). |

### 5.8 Actuariat (risk-lab)

| Point | Ce qu'il faut savoir |
|---|---|
| Tarification | freMTPL2, 100 000 contrats, 20 000 mis de côté. GLM, GLM Tweedie, gradient boosting contre la prime unique. Gini : 0,313, 0,324, 0,374. Tous battent la prime unique ; sur le coût moyen seul, le GLM fait moins bien (l'écran le dit). |
| Provisionnement | Chain-Ladder, Bornhuetter-Ferguson et une approche par apprentissage sur des triangles publiés (RAA, GenIns, UK Motor). Rétro-test sur la dernière diagonale : aucune méthode ne gagne partout. Redonne les valeurs publiées par Mack (52 135 sur RAA). |
| Ruine | Poisson × lognormale, 5 000 simulations, vérifiée par la formule fermée à 1 % près, intervalle de Wilson. |
| XAI · Où | SHAP exact en euros de prime, LIME en contrôle · Actuariat ; [ADR-038](../decisions/ADR-038-actuariat.md). |

### 5.9 Outils de la Salle des jeux

| Point | Ce qu'il faut savoir |
|---|---|
| Méthode | Modèles GBM, Merton, Ornstein-Uhlenbeck calibrés sur les séances jouées (500 chemins de 5 séances) ; agent Q-learning entraîné à l'instant sur 400 histoires synthétiques, comparé à « rester investi » sur 200 autres. |
| Contre la triche | Les outils ne lisent que les séances déjà jouées (test dédié). |
| Pourquoi pas PPO | L'agent PPO demande 554 séances réelles ; une partie en compte 20 à 60 ([ADR-047](../decisions/ADR-047-salle-des-jeux.md) D4). |

## 6. Les formules clés

Chaque formule a sa fiche et un test avec un exemple calculé à la main ([`docs/formules.md`](../formules.md)).

| Fiche | En une ligne | Petit exemple |
|---|---|---|
| F-MKT-01 GBM | Le prix suit une marche au hasard proportionnelle, toujours positive. | 100, µ = 5 %, σ = 20 %, un an, Z = 0 → 103,05 |
| F-MKT-06 Obligation | Prix = somme des flux actualisés sur la courbe officielle. | Coupon 4 %, 2 ans, courbe 4 % → 99,85 |
| F-TRD-04 Fourchette | On achète un peu au-dessus du milieu, on vend un peu en dessous. | Milieu 250, 5 pb → achat 250,0625 |
| F-TRD-05 Glissement | Plus l'ordre est gros face au volume, plus le prix bouge (racine carrée). | 400 Apple → 3 USD de glissement |
| F-TRD-06 Frais | Un pourcentage du montant. | 100 028 USD × 10 pb = 100,03 USD |
| F-TRD-08 Prix moyen | Moyenne des achats pondérée par les quantités. | 10 à 100 puis 10 à 120 → 110 |
| F-TRD-11 P&L latent | Valeur actuelle − coût d'achat. | 10 achetées 100, cours 112 → +120 (+12 %) |
| F-RSK-02 VaR historique | La perte que l'on ne dépasse que 5 jours sur 100. | 40 jours, pires −5 % et −3 % → VaR 95 % = 3 % |
| F-RSK-02 Expected Shortfall | La perte moyenne des pires jours. | (5 % + 3 %) / 2 = 4 % |
| F-RSK-03 VaR paramétrique | VaR = z × écart-type − moyenne (loi normale). | 1,645 × 2 % − 0,1 % = 3,19 % |
| F-RSK-05 Sharpe | Rendement en plus du sans-risque, par unité de volatilité. | +10 %, −10 %, +10 % → 4,57 |
| F-RSK-06 Baisse maximale | La plus forte chute depuis un plus haut. | 120 → 90 = 25 % |
| F-RSK-07 Bêta | Combien l'actif bouge quand l'indice bouge de 1. | 1,4 : il amplifie l'indice |
| F-RSK-08 Concentration (HHI) | Somme des carrés des parts. | 50 %, 30 %, 20 % → 0,38 (≈ 2,6 lignes égales) |
| F-RSK-10 Duration | Durée moyenne des flux ; sensibilité au taux. | 2 ans, 5 % → 1,95 an |
| F-ANA-02 RSI | Force des hausses contre les baisses, de 0 à 100. | +1, +1, −1, +2, −1 → 66,7 |
| F-STR-02 Rendement annualisé | (1 + R)^(252 / n) − 1. | +21 % en 126 séances → +46,41 % par an |
| F-STR-03 Backtest sans triche | Décidé à la clôture du jour J, exécuté à l'ouverture de J + 1. | Achat signalé le jour 1, exécuté le jour 2 |
| F-AI-02 Walk-forward | Apprendre sur le passé, tester sur la suite, avec une purge. | Dernière ligne apprise + 5 ≤ début du test |
| F-AI-11 Sentiment | Positif − négatif. | 0,80 − 0,05 = +0,75 |
| F-AI-17 Récompense de l'agent | Rendement total − baisse maximale. | ln 1,1 − 0,25 = −0,15 |
| F-ARN-01 Score de l'Arène | Rendement − ½ baisse maximale. | 4,5 % − ½ × 10 % = −0,5 point |
| F-GAM-02 Score de la Salle des jeux | 1 000 R + 100 R / max(D ; 1 %) − 500 D. | R = 5 %, D = 4 % → 155 |
| F-ST-03 Créances classées | Elles montent avec le chômage et baissent avec la croissance. | 10 %, +2 pts chômage, −4 pts croissance, +1 → 13,04 % |
| F-ACT-01 Prime pure | Fréquence × coût moyen. | 0,5 sinistre par an × 450 € = 225 € |
| F-ACT-04 Prime commerciale | Prime pure / (1 − frais − bénéfice). | 70 / 0,70 = 100 € |
| F-ACT-10 Chain-Ladder | On prolonge le triangle avec les rapports d'un âge au suivant. | Provisions 0 + 16,8 + 79,9 = 96,7 |

## 7. Sécurité, tests et qualité

### 7.1 Sécurité ([ADR-005](../decisions/ADR-005-securite-identite-audit.md))

| Protection | Comment | D'où ça vient |
|---|---|---|
| Mots de passe | Hachés en Argon2id ; 12 caractères au moins | [`Argon2PasswordHasher.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/identity/infrastructure/Argon2PasswordHasher.java) |
| Jetons | Jeton d'accès de 15 min, en mémoire ; jeton de rafraîchissement en cookie `HttpOnly`, remplacé à chaque usage ; rejeu détecté | [rapport §6.2](rapport-technique.md) |
| Verrouillage · 2FA | 5 échecs → 15 min de blocage ; code TOTP à 6 chiffres | `application.yml`, [`Totp.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/identity/domain/Totp.java) |
| Rôles | 4 rôles, 27 permissions, vérifiés par chaque service | `@PreAuthorize`, `require_permission` |
| Chiffrement | AES-256-GCM des e-mails et secrets 2FA ; clés dans l'environnement | [`AesGcmFieldCipher.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/shared/infrastructure/security/AesGcmFieldCipher.java) |
| Journal d'audit | Ajout seul garanti par la base ; chaque ligne contient l'empreinte de la précédente | [`AuditChain.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/audit/domain/AuditChain.java) |
| Réseau | HTTPS, en-têtes (CSP, HSTS), CORS strict, débit limité au gateway | [`nginx.conf.template`](../../apps/web/nginx.conf.template) |
| Ordres | Clé d'idempotence : un double clic ne passe jamais deux ordres | [`OrderController.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/trading/api/OrderController.java) |
| Secrets | Aucun secret dans le dépôt : `.env` hors de git, `.env.example` documenté | [`.env.example`](../../.env.example) |
| Connexion sociale | OpenID Connect, code + PKCE, `state` et `nonce` vérifiés ; jamais de liaison sur une adresse non vérifiée sans lien reçu par e-mail ; alerte de nouvelle connexion | [ADR-051](../decisions/ADR-051-connexion-sociale.md) |

### 7.2 Tests et qualité (passage final du 08/11/2026)

| Partie | Tests | Outils |
|---|---:|---|
| core-api · gateway | 887 · 93 | JUnit 5, Testcontainers (vraie PostgreSQL et Redis), ArchUnit, Spring Modulith |
| market-engine · ai-service · risk-lab | 1 365 · 248 · 281 | pytest, hypothesis |
| Bibliothèques Python partagées | 136 | pytest |
| Interface | 1 395 | Vitest, Testing Library |
| Contrôles du dépôt | 30 | unittest (traçabilité, nettoyage) |
| Parcours de bout en bout | 343 | Playwright, axe-core (accessibilité), sur l'interface seule et sur la plateforme réelle |
| **Total** | **4 778** | |

| Contrôle | Ce qu'il garantit |
|---|---|
| `task check` | Lint, formatage, types, tous les tests et la construction, avant chaque commit. |
| `task test:e2e:stack` | Les parcours sur la plateforme réelle démarrée. |
| Couverture ≥ 80 % sur le domaine | Les règles métier sont testées (JaCoCo, pytest-cov). |
| Lighthouse de l'accueil sur téléphone | Performance 92, accessibilité 100, décalage de mise en page 0. |
| Matrice de traçabilité | Chaque exigence → module → écran → test → statut ; un contrôle vérifie que chaque test cité existe. |

## 8. La chronologie

| Date | Étape | Ce qui a été fait |
|---|---|---|
| 26/10 | Phase 0 | Sujet relu, 160 exigences numérotées, stack et architecture décidées. |
| 26-27/10 | Phase 1 | Socle Docker, design system, CI, Taskfile. |
| 27/10 | Phase 2 | Comptes, rôles, JWT, 2FA, chiffrement, journal d'audit chaîné. |
| 27/10 | Phase 2B | Mise en ligne mise en attente (0 €). |
| 27-28/10 | Phase 3 | Marchés : catalogue, 3 modes de prix, bougies, données officielles. |
| 28-29/10 | Phase 4 | Ordres, portefeuilles, risque avant et après l'ordre. |
| 31/10 | Phase 5 | Backtests sans biais, constructeur de stratégies, Mes analyses. |
| 02-03/11 | Phase 6 | Académie (leçons, quiz, scénarios) et Arène (concours, défis, badges). |
| 03-06/11 | Phase 7 | IA des marchés : tendance, régimes, score, sentiment, recommandations, agent, XAI. |
| 06/11 | Phase 8 | Stress testing bancaire, banques islamiques et conventionnelles, XAI. |
| 06/11 | Phase 9 | Actuariat : tarification, marges, sinistralité, provisions, ruine. |
| 06/11 | Phase 10 | Administration et supervision. |
| 07/11 | Phase 11 | Fonctionnalités originales (crises rejouées, duel contre l'agent…). |
| 07/11 | Phase 12 | Qualité finale, rapport, présentation, guide de soutenance. |
| 07/11 | Lots 0 à 2 | Décisions appliquées ; accueil et Découvrir ; marchés et fiche instrument. |
| 08/11 | Lots 3 à 6 | Places du monde ; gestion des utilisateurs ; portefeuilles d'exemple ; stratégies et agent expliqués. |
| 08/11 | Lots 7 et 8 | Salle des jeux (20 niveaux) ; finitions du tableau de bord, relecture à 768 px. |
| 08/11 | Lot 9 | Un seul composant d'onglets, en-têtes harmonisés, 164 places, rapport final. |
| 09-10/11 | Série « guide et corrections » | Ce guide ; thème mémorisé partout ; Salle des jeux administrée et suivi des joueurs ; connexion Google et Microsoft, e-mails de sécurité ; notifications, alertes de prix et annonces. |
| 10/11 | Programme de la semaine | Lot B : prix réels au maximum. Lot C : chaque page dit à quoi elle sert, nouvelle typographie, images d'archives, un logo par instrument, seulement les places qui ont des données, connexion en écran partagé, références de design en principes. Lot D : le stress testing répond lui-même à chaque question (onglet « Comprendre »), vraies années, scénarios et seuils sourcés, rapport PDF détaillé. Lots E à J en cours : marchés et ticket expliqués, Dali. |
| 11-12/11 | Programme de la semaine (suite) | Lot D : le stress testing répond à ses propres questions. Lots E à G : Marchés, Trader, Stratégies, Agent IA, Mes analyses et Modèles d'IA expliqués, chaque valeur en un clic. Lot H : Académie guidée, Salle des jeux en chandeliers et en temps compressé, Arène expliquée. Lot I : Dali, l'assistant du site. Lot J : finitions et bilan. |

## 9. Les limites honnêtes

| Limite | Pourquoi | D'où ça vient |
|---|---|---|
| Pas en ligne | Aucun hébergement gratuit retenu ; mise en ligne reportée (3 exigences). | [ADR-006](../decisions/ADR-006-mise-en-ligne.md) |
| Yahoo et BCT en usage local seulement | Leurs conditions interdisent la rediffusion ; masqués aux visiteurs. | [ADR-010](../decisions/ADR-010-sources-temps-reel.md) |
| Bourse de Tunis simulée | Aucune source gratuite et autorisée des cours. | [ADR-016](../decisions/ADR-016-catalogue-de-500-instruments.md) |
| Les modèles de prédiction ne battent pas la référence | Marchés presque efficients ; c'est dit à l'écran. | §5.1 |
| Agent : une graine, une année de test | Un résultat isolé ne prouve rien de général. | [ADR-028](../decisions/ADR-028-ia-des-marches.md) D13 |
| Sentiment : peu d'historique | Deux mois de titres ; GDELT a refusé l'accès (429). | ADR-028 D11 |
| Traduction française non relue | 60 phrases attendent une relecture humaine. | ADR-028 D10 |
| Stress test : sensibilités américaines | Pas d'historique tunisien assez long. | [ADR-037](../decisions/ADR-037-stress-testing-bancaire.md) D2 |
| Risque de change hors de la covariance | Rendements pris dans la devise de chaque ligne. | ADR-028 D12 |
| Crises d'avant 2007 simulées | L'historique commence en 2007. | [ADR-047](../decisions/ADR-047-salle-des-jeux.md) |
| Seuils pédagogiques à valider | Filtre islamique, verdict du stress test. | rapport §18 |
| CI GitHub bloquée depuis le 05/11 | Minutes gratuites épuisées ; vérification locale complète à la place. | [ADR-032](../decisions/ADR-032-ci-sobre-et-verification-locale.md) |

## 10. Les 25 questions probables du jury

| # | Question | Réponse courte |
|---:|---|---|
| 1 | Pourquoi plusieurs services ? | Java pour l'argent et les droits, Python pour le calcul et l'IA ; une seule porte d'entrée. |
| 2 | Pourquoi pas des microservices partout ? | core-api est un monolithe modulaire : modules séparés et vérifiés, sans le coût du réseau. |
| 3 | Comment l'interface reste-t-elle d'accord avec l'API ? | Le client est généré depuis OpenAPI : un changement d'API casse la compilation. |
| 4 | Les prix sont-ils réels ? | Oui quand une source gratuite et autorisée existe ; sinon simulés. Le badge le dit toujours. |
| 5 | Que se passe-t-il si Yahoo tombe ? | Chaque instrument garde son dernier vrai cours, avec son heure et la mention « fil interrompu » ; jamais un prix simulé à sa place. La source est réessayée (ADR-053). |
| 6 | Pourquoi la Bourse de Tunis est-elle simulée ? | Aucune source gratuite autorisée ; c'est étiqueté « Simulé ». |
| 7 | Pourquoi pas de `double` pour l'argent ? | Un flottant ne représente pas 0,10 exactement ; on utilise `BigDecimal` et `Decimal`. |
| 8 | Comment un ordre est-il exécuté ? | Au prix du moment, avec fourchette, glissement et frais du modèle d'exécution unique, dans une transaction. |
| 9 | Qu'est-ce que la VaR affichée ? | La perte dépassée seulement 5 jours sur 100, sur un jour, par trois méthodes. |
| 10 | Comment évitez-vous de tricher dans un backtest ? | Décision à la clôture de J, exécution à l'ouverture de J + 1 ; un test change l'avenir et vérifie que rien ne bouge. |
| 11 | Qu'est-ce que le walk-forward ? | Apprendre sur le passé, tester sur la suite, avancer ; jamais de mélange aléatoire des dates. |
| 12 | Vos modèles battent-ils le marché ? | Non : la prédiction fait à peu près comme la référence naïve, et l'écran le dit. |
| 13 | Alors à quoi sert l'IA ? | À apprendre à juger un modèle : comparer, expliquer, mesurer l'incertitude. |
| 14 | Qu'expliquent SHAP et LIME ? | La part de chaque variable dans une prédiction ; LIME contrôle SHAP sur la même prédiction. |
| 15 | Où voit-on les modèles ? | Dans MLflow (paramètres, graine, mesures) et dans « Modèles IA » côté administrateur. |
| 16 | Pourquoi l'agent fait-il moins bien que garder l'action ? | Une année de forte hausse favorise l'achat conservé ; l'agent paie des coûts à chaque changement. |
| 17 | Qu'est-ce qu'une banque non conventionnelle ? | Une banque islamique : pas d'intérêt, partage des pertes ; comparée aux banques conventionnelles. |
| 18 | Pourquoi des données américaines pour un stress test tunisien ? | Les banques tunisiennes n'ont pas d'historique de crise ; on transpose des variations relatives. |
| 19 | Comment calculez-vous une prime d'assurance ? | Fréquence × coût moyen (GLM ou gradient boosting), puis divisée par (1 − chargements). |
| 20 | Où est stocké le jeton ? | En mémoire ; le jeton de rafraîchissement dans un cookie inaccessible au JavaScript. |
| 21 | Comment prouvez-vous que l'audit n'a pas été modifié ? | La base refuse toute modification, et chaque ligne contient l'empreinte de la précédente. |
| 22 | Un trader peut-il appeler une API d'administration ? | Non : chaque service vérifie la permission, et le refus est audité. |
| 23 | Comment savez-vous que ça marche ? | 4 778 tests, dont des parcours complets sur la vraie plateforme, et une matrice de traçabilité. |
| 24 | Combien ça coûte ? | 0 € : outils et données gratuits. |
| 25 | Qu'est-ce qui reste à faire ? | La mise en ligne, la relance de la CI, la validation des seuils pédagogiques par l'encadrant. |

## 11. Glossaire

| Mot | En une phrase |
|---|---|
| ADR | Une décision technique écrite, avec ses options et sa raison. |
| API · endpoint | La porte par laquelle un programme en appelle un autre ; une adresse précise de cette porte. |
| ARIMA | Modèle statistique qui prévoit une série à partir de ses propres valeurs passées. |
| Argon2id | Méthode lente et sûre pour transformer un mot de passe en empreinte. |
| Backtest | Rejouer une stratégie sur l'historique pour voir ce qu'elle aurait donné. |
| Bêta | Combien un actif bouge quand le marché bouge de 1. |
| Biais d'anticipation | Utiliser par erreur une information du futur dans un test. |
| Bougie (OHLC) | Ouverture, plus haut, plus bas et clôture d'une période. |
| Chain-Ladder | Méthode qui estime l'argent à garder pour les sinistres pas encore réglés. |
| Cholesky | Calcul qui permet de tirer des chocs liés entre eux comme dans la réalité. |
| CSP · HSTS | En-têtes qui disent au navigateur quoi charger et d'utiliser toujours HTTPS. |
| Docker · conteneur | Une boîte qui contient un service et tout ce qu'il faut pour le lancer. |
| DQN · PPO | Deux algorithmes d'apprentissage par renforcement. |
| Drawdown | La plus forte baisse depuis un plus haut. |
| Duration | Durée moyenne des flux d'une obligation ; mesure sa sensibilité au taux. |
| Expected Shortfall (ES) | Perte moyenne des pires jours, au-delà de la VaR. |
| FinBERT | Modèle de langage entraîné à lire le ton des textes financiers. |
| Fourchette (spread) | Écart entre le prix d'achat et le prix de vente. |
| Gateway | La porte d'entrée unique de toutes les requêtes. |
| GBM | Modèle de prix où la variation est proportionnelle au prix, avec du hasard. |
| Gini | Mesure de 0 à 1 de la capacité d'un tarif à séparer les bons et les mauvais risques. |
| Glissement (slippage) | Le prix bouge pendant l'exécution d'un gros ordre. |
| GLM | Régression généralisée, standard de la tarification d'assurance. |
| HMAC · empreinte | Résumé d'un texte, signé avec une clé, qui change si le texte change. |
| Idempotence | Une même demande répétée n'a d'effet qu'une fois. |
| Isolation Forest | Modèle qui repère les points faciles à isoler, donc inhabituels. |
| JWT | Jeton signé qui prouve qui l'on est et ce qu'on a le droit de faire. |
| LIME | Explique une prédiction en testant de petites variations autour d'elle. |
| LSTM | Petit réseau de neurones qui lit une série dans l'ordre. |
| Markowitz | Répartition qui cherche le meilleur rendement pour un risque donné. |
| Merton (sauts) | Modèle de prix qui ajoute des chocs brusques, comme un krach. |
| MIC | Code ISO de quatre lettres d'une place boursière (XNYS pour New York). |
| MLflow | Outil qui garde chaque entraînement, ses réglages et ses mesures. |
| Modèle d'exécution | Le calcul du prix réellement payé : fourchette, glissement, frais. |
| Monte Carlo | Tirer des milliers de scénarios au hasard pour mesurer un risque. |
| Nelson-Siegel | Formule qui dessine une courbe des taux lisse. |
| OpenAPI | Description standard d'une API, d'où le client est généré. |
| OpenID Connect · PKCE | Connexion avec un compte Google ou Microsoft ; protection du code échangé. |
| Ornstein-Uhlenbeck | Modèle d'une valeur qui revient vers sa moyenne (taux, matières premières). |
| P&L réalisé · latent | Gain ou perte encaissé ; gain ou perte sur une position encore ouverte. |
| Parité de risque | Répartition où chaque ligne apporte la même part de risque. |
| Q-learning | Apprentissage par renforcement avec un tableau de valeurs. |
| Redis pub/sub | Diffusion instantanée d'un message à tous les abonnés. |
| Régression logistique | Modèle simple qui donne la probabilité d'une classe. |
| RSI | Indicateur de 0 à 100 de la force des hausses face aux baisses. |
| SHAP | Explique une prédiction en donnant à chaque variable sa juste part. |
| Sharpe | Rendement gagné en plus du sans-risque, par unité de volatilité. |
| Solvabilité | Fonds propres d'une banque rapportés à ses actifs risqués. |
| Stress test | Mesurer ce qui arrive à une banque dans un scénario très défavorable. |
| STOMP · WebSocket | Connexion ouverte en permanence pour pousser les prix au navigateur. |
| TF-IDF | Poids d'un mot : fréquent dans ce texte, rare ailleurs. |
| TOTP · 2FA | Code à 6 chiffres qui change toutes les 30 secondes, en plus du mot de passe. |
| Transaction | Un groupe d'écritures en base, toutes validées ou toutes annulées. |
| VaR | Perte qui n'est dépassée qu'avec une faible probabilité, sur un horizon. |
| Walk-forward | Validation qui apprend sur le passé et teste sur la suite, en avançant. |
| XAI | IA explicable : dire pourquoi un modèle a donné sa réponse. |
| XGBoost | Ensemble d'arbres de décision, appris les uns après les autres. |

## 12. La mission « produit réel » (17/11/2026)

Six lots, une décision par ADR (088 à 093) :

| Lot | Ce qui change | Pourquoi ce choix |
|---|---|---|
| A | Accueil sans la section des profils ; barre du haut en une pastille ; icônes Lucide ; tableaux de bord avec moins de texte | données d'abord, l'explication derrière « ? » (ADR-088) |
| B | Risk Lab : trois sévérités, banques de l'EBA et de la Fed, transparence, stress tests publiés pour tous, point de rupture, tornade, crédit Vasicek, LCR, pairs, actuariat guidé | des chiffres de superviseurs, jamais recalculés ; ce qui n'est pas sourçable est dit (ADR-089) |
| C | Diversification et règles par secteur et zone avant l'ordre ; module Structuration | un modèle inspire, une politique validée encadre, aucun ordre n'est passé à la place du trader (ADR-090) |
| D | Export détaillé de l'historique ; fiche du modèle de l'agent ; Dali corrigé, « Comment lire cette page ? », Dali plein écran | écrit par le serveur, rien de reconstitué (ADR-091) ; corrections sans toucher aux prompts, le rejeu fait preuve (ADR-092) |
| E | Salle des jeux : briefing, durée choisie, débriefing ; Arène : brouillon, annonces, calendrier, Sharpe, garde-fous | ADR-093 ; F-GAM-08 et F-ARN-03 |
| F | Guides, captures avant/après, rapport `rapport-ext131-160.md` | |


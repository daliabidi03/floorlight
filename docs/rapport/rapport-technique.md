# Floorlight — Rapport technique

**Simulateur pédagogique de salle de marché** · Projet Intégré ESPRIT, option Fintech, 2026-2027 · projet individuel de Mouhamed Ali ABIDI · état au 08/11/2026 : Phases 0 à 12 terminées, série de travaux « lots 0 à 9 » fusionnée dans `main` après vérification complète sur la plateforme réelle (§13).

> Lire ce rapport : chaque affirmation renvoie au fichier du dépôt qui la prouve (liens relatifs, ouvrables dans le dépôt). Les captures du §4 ont été prises le 02/11/2026 sur la plateforme démarrée ; celles de la Salle des jeux et du tableau de bord du lot 8 sont dans [`docs/captures/design/`](../captures/design/) ([`apps/web/e2e/report-captures.spec.ts`](../../apps/web/e2e/report-captures.spec.ts)). Les diagrammes sont écrits en Mermaid ([`diagrammes/`](diagrammes/)) et rendus en SVG.

## Sommaire

1. [Le projet en une page](#1-le-projet-en-une-page)
2. [Le cahier des charges et sa couverture](#2-le-cahier-des-charges-et-sa-couverture)
3. [Les utilisateurs et leurs rôles](#3-les-utilisateurs-et-leurs-rôles)
4. [Comment le site fonctionne : le parcours d'un client](#4-comment-le-site-fonctionne--le-parcours-dun-client)
5. [Architecture](#5-architecture)
6. [Circulation des requêtes](#6-circulation-des-requêtes)
7. [Les données et les API externes](#7-les-données-et-les-api-externes)
8. [La base de données](#8-la-base-de-données)
9. [Les modèles financiers et les formules](#9-les-modèles-financiers-et-les-formules)
10. [Sécurité](#10-sécurité)
11. [Design et ergonomie](#11-design-et-ergonomie)
12. [Technologies](#12-technologies)
13. [Qualité](#13-qualité)
14. [Où trouver quoi](#14-où-trouver-quoi)
15. [Installer et lancer en 5 commandes](#15-installer-et-lancer-en-5-commandes)
16. [Scénario de démonstration de 10 minutes](#16-scénario-de-démonstration-de-10-minutes)
17. [Les 30 questions probables des professeurs](#17-les-30-questions-probables-des-professeurs)
18. [Limites honnêtes et suite prévue](#18-limites-honnêtes-et-suite-prévue)
19. [Glossaire et liste des ADR](#19-glossaire-et-liste-des-adr)

---

## 1. Le projet en une page

**Le sujet.** Les professeurs demandent une plateforme web qui reproduit une salle de marché pour apprendre : trading virtuel sur plusieurs classes d'actifs, gestion du risque, formation, intelligence artificielle (prédiction, agent de trading, sentiment), stress testing des banques conventionnelles et islamiques, IA explicable et actuariat, avec sécurité et administration ([sujet original](../00-cahier-des-charges-original.pdf), [cahier des charges détaillé](../01-cahier-des-charges.md)).

**Floorlight** (« la lumière du *trading floor* ») est cette plateforme. Un client s'inscrit, reçoit de l'argent virtuel, suit les marchés en direct, passe des ordres dont le coût et le risque sont affichés **avant** l'envoi, suit son portefeuille, et teste des stratégies sur l'historique. Les collaborateurs (administrateur, formateur, analyste) gèrent les comptes, les données et les paramètres de simulation. Tout est en français, en thème sombre ou clair.

**Ses principes**, écrits dans [`CLAUDE.md`](../../CLAUDE.md) et tenus depuis le premier jour :
- **données honnêtes** : chaque prix dit s'il est réel différé, calculé, rejoué ou simulé ; chaque source est citée avec sa licence ;
- **exactitude financière** : montants en décimal exact (jamais en virgule flottante), 190 formules documentées et testées, chacune avec un exemple calculé à la main ;
- **rien sans preuve** : une fonctionnalité n'est terminée que si ses tests passent et si son parcours réel passe sur la plateforme démarrée.

**Chiffres clés réels** (relevés le 08/11/2026) :

| Mesure | Valeur | Preuve |
|---|---|---|
| Instruments au catalogue | **1 105** : 956 actions, 31 obligations, 25 matières premières, 44 paires de devises, 49 indices ; 62 instruments vedettes | [`catalogue_facts.py`](../../services/market-engine/tests/integration/catalogue_facts.py) · [`e2e/markets.spec.ts`](../../apps/web/e2e/markets.spec.ts) |
| Places boursières | **164** au registre : les membres et affiliés de la WFE, 29 grandes places hors de la fédération, et une bourse de valeurs (ISO 10383) pour chacun des 48 pays qui n'en avaient pas ; 62 avec horaires et jours fériés, 53 qui portent des instruments | [ADR-043](../decisions/ADR-043-places-du-monde.md) · [`test_place_registry.py`](../../services/market-engine/tests/domain/test_place_registry.py) |
| Sources de données citées | **44** codes de source, dont **22** officielles | `GET /api/v1/market/public/sources` · [`test_public_demo_integration.py`](../../services/market-engine/tests/integration/test_public_demo_integration.py) |
| Exigences du cahier des charges | **229** : **213** faites, **13** du programme de la semaine en cours (lots E à J), **3** reportées (mise en ligne) | [`matrice-tracabilite.md`](../matrice-tracabilite.md) |
| Formules documentées | **190** fiches, chacune avec son test | [`formules.md`](../formules.md) |
| Décisions d'architecture (ADR) | **49** | [`docs/decisions/`](../decisions/) |
| Historique | plus de 420 commits depuis le 26/10/2026 | `git log` |

### 1.1 Ce que Floorlight fait aujourd'hui

| Module | Ce qu'on y fait | Décisions |
|---|---|---|
| Marchés et trading | 1 105 instruments en direct (simulé, rejeu historique ou réel différé), fiche à onglets, ordres au marché, limite, stop et stop-limite, coût et risque avant l'envoi, protections ; chaque valeur affichée s'explique en un clic : comment on l'obtient, sur quelles données, d'où elles viennent, selon quelle norme, avec un exemple ; un carnet d'ordres simulé, déduit du modèle d'exécution, un guide « Comment trader ici » et l'analyse de chaque ordre (raison, coûts, résultat, risque) | [ADR-012](../decisions/ADR-012-trading-portefeuille-risque.md), [ADR-016](../decisions/ADR-016-catalogue-de-500-instruments.md), [ADR-034](../decisions/ADR-034-valeurs-de-marche.md), [ADR-058](../decisions/ADR-058-marches-expliques.md), [ADR-059](../decisions/ADR-059-trader-explique.md) |
| Portefeuilles et risque | P&L réalisé et latent, VaR et ES, limites de risque, alertes, performance contre un indice, portefeuille d'exemple étiqueté « Exemple » | [ADR-012](../decisions/ADR-012-trading-portefeuille-risque.md), [ADR-045](../decisions/ADR-045-portefeuilles-d-exemple.md) |
| Stratégies | backtests au même modèle d'exécution que les ordres, rapport expliqué, test face à l'incertitude (300 histoires, verdict écrit), stratégie en marche réelle ; « Comment ce résultat est obtenu » : l'outil de chaque étape et le calcul de chaque mesure ; « Mes analyses » s'exporte en détail, une ligne par valeur, avec son dictionnaire | [ADR-021](../decisions/ADR-021-strategies-et-backtesting.md), [ADR-040](../decisions/ADR-040-fonctionnalites-originales.md), [ADR-046](../decisions/ADR-046-strategies-et-agent.md), [ADR-060](../decisions/ADR-060-strategies-agent-analyses-modeles-expliques.md) |
| IA des marchés et XAI | prédiction de tendance comparée à une référence simple, recommandations, régimes et anomalies, sentiment des actualités (FinBERT), agent de trading PPO et DQN, explications SHAP et LIME ; un guide qui dit quelle IA prévoit, comment ses cinq modèles sont construits, entraînés et utilisés, et la méthode, les seuils et les normes de ses signaux, lus dans son code ; l'agent dit ce qu'il est, où il tourne et sur quelles données il apprend ; la page « Modèles d'IA » dit pourquoi elle existe et sur quels critères chaque modèle est choisi | [ADR-028](../decisions/ADR-028-ia-des-marches.md), [ADR-058](../decisions/ADR-058-marches-expliques.md), [ADR-060](../decisions/ADR-060-strategies-agent-analyses-modeles-expliques.md) |
| Dali, l'assistant du site | une icône dans la barre du haut : il répond avec nos contenus (pages, glossaire, leçons, formules, décisions, jeux de données), cite toujours sa source, dit quand il ne sait pas, ne conseille jamais d'investissement et respecte les rôles ; à 0 €, sans service extérieur | [ADR-062](../decisions/ADR-062-dali-assistant-du-site.md) |
| Académie et Arène | parcours, leçons, quiz, évaluations, stratégies avancées, scénarios de marché et crises réelles rejouées, concours au classement ajusté au risque, défis et badges ; des leçons guidées pas à pas (l'essentiel d'abord, le schéma tôt) et une Arène qui dit ce qu'elle est, pourquoi chaque choix et où l'on est | [ADR-023](../decisions/ADR-023-academie-et-arene.md) à [ADR-027](../decisions/ADR-027-contenus-pedagogiques.md), [ADR-061](../decisions/ADR-061-academie-salle-des-jeux-arene-guidees.md) |
| Salle des jeux | 20 niveaux en 5 chapitres (crises réelles, simulées et mondes fictifs), outils du joueur (modèles, stratégies, agent), score, classement dans l'Arène, rapport de fin de niveau ; chandeliers japonais (vrais pour une crise réelle), temps compressé avec pause à chaque phase, « ce qui s'est passé et pourquoi » | [ADR-047](../decisions/ADR-047-salle-des-jeux.md), [ADR-061](../decisions/ADR-061-academie-salle-des-jeux-arene-guidees.md) |
| Stress testing bancaire | banques conventionnelles et islamiques, scénarios, modèles comparés, résultats expliqués ; un onglet « Comprendre » qui répond à chaque question, les vraies années, la source de chaque seuil et de chaque scénario, un rapport PDF détaillé | [ADR-003](../decisions/ADR-003-banques-non-conventionnelles.md), [ADR-037](../decisions/ADR-037-stress-testing-bancaire.md), [ADR-057](../decisions/ADR-057-stress-testing-qui-s-explique.md) |
| Actuariat | tarification, marges, sinistralité, provisionnement (Chain Ladder), probabilité de ruine | [ADR-038](../decisions/ADR-038-actuariat.md) |
| Administration et supervision | comptes (cycle de vie complet, actions groupées, continuité de l'administrateur), données de marché, paramètres de simulation, résultats, statistiques, supervision, journal d'audit chaîné | [ADR-019](../decisions/ADR-019-console-d-administration.md), [ADR-039](../decisions/ADR-039-administration-des-resultats.md), [ADR-044](../decisions/ADR-044-gestion-des-utilisateurs.md) |
| Tableau de bord | planète des marchés, liste de suivi, carte de chaleur, plus fortes variations, calendrier macroéconomique, widgets du portefeuille, disposition personnalisable | [ADR-036](../decisions/ADR-036-tableau-de-bord-verre-intelligent.md), [ADR-048](../decisions/ADR-048-finitions.md) |
| Site public | accueil, Découvrir, places du monde, sources et méthodologie, sans compte | [ADR-029](../decisions/ADR-029-site-public.md), [ADR-042](../decisions/ADR-042-accueil-et-decouvrir.md), [ADR-043](../decisions/ADR-043-places-du-monde.md) |

![Page d'accueil publique, thème sombre](captures/01-accueil.jpg)

---

## 2. Le cahier des charges et sa couverture

Le sujet a été réécrit en exigences numérotées, chacune avec un critère d'acceptation ([`docs/01-cahier-des-charges.md`](../01-cahier-des-charges.md)) : 160 au départ, 188 avec les fonctionnalités originales (EXT-01 à EXT-16) et la série du 07/11/2026 (EXT-17 à EXT-44), 199 avec la série du 09/11/2026 (EXT-45 à EXT-55 : guide, thème, Salle des jeux administrée, connexion sociale, notifications), 229 avec le programme de la semaine du 10/11/2026 (EXT-56 à EXT-85, en cours : prix réels, clarté et beauté du site, stress testing, Dali). La [matrice de traçabilité](../matrice-tracabilite.md) relie chaque exigence à son module, son écran, son API, ses tests et son statut.

| Section du cahier des charges | Faites ✅ | À faire | Reportées ⏸ |
|---|---:|---:|---:|
| 0. Contexte (CTX) | 6 | 0 | 0 |
| 1. Objectifs (OBJ) | 10 | 0 | 0 |
| 2. Interface utilisateur (UI) | 9 | 0 | 0 |
| 3.1 Opérations de trading (TRD) | 5 | 0 | 0 |
| 3.2 Gestion du risque (RSK) | 4 | 0 | 0 |
| 3.3 Analyse financière (ANA) | 5 | 0 | 0 |
| 4. Formation (FOR) | 9 | 0 | 0 |
| 5. Intelligence artificielle (IA, IA-PRD, IA-AGT, IA-SNT) | 12 | 0 | 0 |
| 6. Stress testing bancaire (ST-*) | 29 | 0 | 0 |
| 7. IA explicable (XAI-*) | 16 | 0 | 0 |
| 8. Actuariat (ACT) | 5 | 0 | 0 |
| 9. Sécurité (SEC) | 8 | 0 | 0 |
| 10. Administration (ADM) | 12 | 0 | 0 |
| 11. Benchmark (REF) | 1 | 0 | 0 |
| 12. Fonctionnalités originales (EXT) | 85 | 0 | 0 |
| 13. Exigences non fonctionnelles (NFR) | 10 | 0 | 3 |
| **Total** | **226** | **0** | **3** |

La série du 09/11/2026 (EXT-45 à EXT-55) a été vérifiée partie par partie sur la plateforme réelle, puis fusionnée (§13). Les 30 exigences du programme du 10/11/2026 (EXT-56 à EXT-85) avancent lot par lot (journal de bord) : toutes faites à la fin du lot J (notifications, prix réels, fondations, stress testing, Marchés expliqués, Trader, Stratégies, Agent IA, Mes analyses, Modèles d'IA, Académie, Salle des jeux, Arène, Dali, finitions) ; bilan point par point : [`docs/demandes/2026-11-09-semaine-bilan.md`](../demandes/2026-11-09-semaine-bilan.md). **Reportées** : NFR-11 à NFR-13, qui supposent une mise en ligne ; elle attend une solution à 0 € ([ADR-006](../decisions/ADR-006-mise-en-ligne.md)).

---

## 3. Les utilisateurs et leurs rôles

Il y a **deux types de compte** ([`AccountType.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/identity/domain/AccountType.java)) :
- **client** : il s'inscrit lui-même, confirme son e-mail, reçoit le rôle TRADER ;
- **collaborateur** : il est invité par un administrateur et choisit son mot de passe depuis le lien reçu.

Les rôles ADMIN et INSTRUCTOR sont **réservés aux collaborateurs** ([`Role.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/identity/domain/Role.java)). Les droits sont des **permissions fines** (25 au total), données aux rôles dans la base ([`V3__identite.sql`](../../services/core-api/src/main/resources/db/migration/V3__identite.sql)) et vérifiées par le serveur à chaque appel ; l'interface ne fait que masquer.

| Fonctionnalité (écran) | Permission | Visiteur | TRADER | ANALYST | INSTRUCTOR | ADMIN |
|---|---|:-:|:-:|:-:|:-:|:-:|
| Accueil, Découvrir, À propos, connexion, inscription | publique | ✓ | ✓ | ✓ | ✓ | ✓ |
| Tableau de bord (`/dashboard`), profil, 2FA, export et suppression de ses données | connecté | – | ✓ | ✓ | ✓ | ✓ |
| Marchés et fiches d'actif (`/markets`) | `market:read` | – | ✓ | ✓ | ✓ | ✓ |
| Passer un ordre (`/trade`) | `order:place` | – | ✓ | – | – | ✓ |
| Portefeuilles, historique (`/portfolios`, `/transactions`) | `portfolio:manage` | – | ✓ | – | – | ✓ |
| Stratégies et backtests (`/strategies`) | `strategy:run` | – | ✓ | ✓ | – | ✓ |
| Agent IA · Académie et Salle des jeux · Arène | `ai:use` · `academy:learn` · `arena:compete` | – | ✓ | ✓ | –/✓/✓ | ✓ |
| Stress testing · Actuariat | `stress_test:run` · `actuarial:use` | – | – | ✓ | – | ✓ |
| Contenus pédagogiques, scénarios | `learning_content:manage`, `market_scenario:manage` | – | – | – | ✓ | ✓ |
| Utilisateurs et rôles · Journal d'audit · Données de marché · Paramètres de simulation · Statistiques · Supervision | `user:*` · `audit:*` · `market_data:manage` · `simulation_settings:manage` · `statistics:read` · `supervision:read` | – | – | – | – | ✓ |

Sources : [`navigation.ts`](../../apps/web/src/app/navigation.ts) (écrans et permissions), [`routes.tsx`](../../apps/web/src/app/routes.tsx), [`RequirePermission.tsx`](../../apps/web/src/features/auth/components/RequirePermission.tsx) ; côté serveur, `@PreAuthorize` dans chaque contrôleur ([exemple](../../services/core-api/src/main/java/tn/esprit/floorlight/identity/api/AdminUserController.java)) et `require_permission` en Python ([`dependencies.py`](../../libs/auth/src/floorlight_auth/dependencies.py)).

**Le visiteur** voit l'accueil vivant, mais jamais un cours d'un fournisseur tiers (Yahoo, BCT) : leurs conditions l'interdisent ; il voit à la place « Réservé aux inscrits » ([ADR-022 D1](../decisions/ADR-022-refonte-visuelle-2.md), [`market_overview.py`](../../services/market-engine/app/domain/market_overview.py)).

**Comptes de démonstration** (créés par `task seed`, mot de passe lu dans la variable `DEMO_ACCOUNTS_PASSWORD` du fichier `.env`, jamais écrit dans le code) : `admin@floorlight.test` (ADMIN), `instructeur@floorlight.test` (INSTRUCTOR), `analyste@floorlight.test` (ANALYST), `trader@floorlight.test` (TRADER) ([`DemoAccountsService.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/identity/application/DemoAccountsService.java)). `task seed:demo` ajoute 200 clients de démonstration avec six mois d'historique rejoué, étiquetés « Démonstration » ([ADR-017](../decisions/ADR-017-clients-de-demonstration.md)).

---

## 4. Comment le site fonctionne : le parcours d'un client

| Étape | Ce qui se passe | Écran |
|---|---|---|
| 1. Découvrir | La page d'accueil montre les marchés en direct, les stratégies, l'économie et les actualités, avec leurs sources. | `https://localhost:5443/` |
| 2. S'inscrire | Pseudonyme, e-mail, mot de passe (12 caractères au moins) ; un e-mail de confirmation est envoyé ([`RegistrationService.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/identity/application/RegistrationService.java)). | `/register` |
| 3. Se connecter | Après confirmation ; 2FA si activée. | `/login` |
| 4. Ouvrir un portefeuille | Argent virtuel dans une devise de référence (USD, EUR, TND…). | `/portfolios` |
| 5. Suivre les marchés | Catalogue de 1 105 instruments, filtres (dont la place de cotation), fiche à onglets de chaque actif ; « Suivre » l'ajoute à la liste de suivi du tableau de bord. | `/markets`, `/markets/KO` |
| 6. Passer un ordre | Au marché, limite, stop, stop-limite ; coût estimé (fourchette, glissement, frais, change) et **feu de risque** affichés avant l'envoi ; protections facultatives. | `/trade?symbol=KO` |
| 7. Suivre son portefeuille | Positions en direct, P&L réalisé et latent, risque (VaR, ES, diversification), alertes. | `/portfolios/{id}` |
| 8. Tester une stratégie | Quatre stratégies comparées sur l'historique, avec le même modèle d'exécution que les vrais ordres, puis face à l'incertitude. | `/strategies`, `/my-analyses` |
| 9. Apprendre | Leçons, quiz, scénarios de marché et crises réelles rejouées. | `/academy` |
| 10. Jouer | Les niveaux de la Salle des jeux, les outils du joueur, le rapport de fin de niveau, puis le classement de l'Arène. | `/game-room`, `/arena` |

![Inscription](captures/03-inscription.jpg)

![Tableau de bord d'un client](captures/05-tableau-de-bord.jpg)

![Marchés : barre de filtres, comptes par option, recherche classée](captures/06-marches.jpg)

![Ticket d'ordre : coût et risque avant l'envoi](captures/07-trader-ticket.jpg)

![Portefeuille : positions et risque](captures/08-portefeuille.jpg)

![Stratégies : backtest de quatre stratégies](captures/10-strategies.jpg)

---

## 5. Architecture

**Niveau 1 (contexte)** : qui utilise Floorlight, et à quoi Floorlight se connecte.

![Diagramme C4 niveau 1](diagrammes/c4-niveau-1.svg)

**Niveau 2 (conteneurs)** : les services et leurs liens.

![Diagramme C4 niveau 2](diagrammes/c4-niveau-2.svg)

| Service | Rôle | Code |
|---|---|---|
| `web` | Nginx : HTTPS, en-têtes de sécurité, fichiers de l'interface React | [`apps/web`](../../apps/web/) |
| `gateway` | Seule porte d'entrée : vérifie le JWT, limite le débit, CORS, correlation-id ; `/internal/**` n'est jamais exposé | [`services/gateway`](../../services/gateway/) |
| `core-api` | Identité, rôles, ordres et exécution, portefeuilles, risque, administration, audit, WebSocket | [`services/core-api`](../../services/core-api/) |
| `market-engine` | Catalogue, bougies, indicateurs, modèle d'exécution unique, backtests, actualités, données officielles | [`services/market-engine`](../../services/market-engine/) |
| `market-feed`, `news-feed`, `official-data`, `market-jobs` | Processus de fond de market-engine (même image, autre commande) : fil des prix, collecte RSS, données officielles, calculs longs | [`app/workers/`](../../services/market-engine/app/workers/) |
| `ai-service`, `ai-jobs` | IA des marchés : prédiction de tendance, sentiment, score des actifs, régimes et anomalies, recommandations, agent de trading, explications (SHAP, LIME) ; `ai-jobs` fait ses calculs longs | [`services/ai-service`](../../services/ai-service/) |
| `risk-lab`, `risk-jobs` | Stress testing bancaire et actuariat, avec leurs explications ; `risk-jobs` fait leurs calculs longs | [`services/risk-lab`](../../services/risk-lab/) |
| `mailpit`, `oidc-fake` | En local seulement : la boîte aux lettres de développement, et le faux fournisseur OpenID Connect des tests de connexion sociale ([ADR-051](../decisions/ADR-051-connexion-sociale.md)) | [`infra/oidc-fake`](../../infra/oidc-fake/) |

**Pourquoi ce découpage** ([ADR-002](../decisions/ADR-002-architecture.md)) :
- **Java pour l'argent et les droits** : transactions fortes, verrous, Spring Security ; les modules internes (`identity`, `trading`, `portfolio`, `risk`…) ont des frontières vérifiées par Spring Modulith et ArchUnit ([`ModularityTests.java`](../../services/core-api/src/test/java/tn/esprit/floorlight/ModularityTests.java)).
- **Python pour le calcul et l'IA** : NumPy, pandas, scikit-learn, PyTorch, SHAP n'ont pas d'équivalent aussi mûr en Java.
- **Un modèle d'exécution écrit une seule fois** ([`libs/execution-model`](../../libs/execution-model/)) : le trading manuel, le backtesting et le futur agent IA paient exactement les mêmes frais et le même glissement ([ADR-002 D7](../decisions/ADR-002-architecture.md)).
- **Un schéma PostgreSQL par service**, sans jointure entre schémas : chaque service possède ses données.

---

## 6. Circulation des requêtes

### 6.1 Une requête ordinaire

![Séquence d'une requête](diagrammes/sequence-requete.svg)

Le navigateur ne parle qu'au gateway ([`application.yml` du gateway](../../services/gateway/src/main/resources/application.yml)). Le gateway route `/api/v1/market/**` vers market-engine, `/api/v1/ai/**` vers ai-service, `/api/v1/risk-lab/**` vers risk-lab, et le reste vers core-api. Chaque service revérifie le jeton et la permission : le gateway n'est pas la seule barrière.

### 6.2 Authentification JWT et rafraîchissement

![Séquence JWT](diagrammes/sequence-jwt.svg)

Le jeton d'accès vit 15 minutes, **en mémoire seulement** ([`session-store.ts`](../../apps/web/src/shared/lib/session-store.ts)) ; le jeton de rafraîchissement est dans un cookie `HttpOnly, Secure, SameSite=Strict` limité à `/api/v1/auth` ([`RefreshCookie.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/identity/api/RefreshCookie.java)). Chaque rafraîchissement remplace le jeton ; un jeton volé et rejoué révoque toute la famille ([`AuthenticationService.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/identity/application/AuthenticationService.java)).

### 6.3 Le temps réel

![Séquence du temps réel](diagrammes/sequence-temps-reel.svg)

Le processus `market-feed` publie chaque prix sur Redis (`market.ticks.<SYMBOLE>`, [`redis_quote_publisher.py`](../../services/market-engine/app/services/redis_quote_publisher.py)). core-api s'y abonne ([`RedisMarketSubscription.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/market/infrastructure/RedisMarketSubscription.java)), déclenche les ordres en attente, puis pousse le prix au navigateur par WebSocket STOMP (`/topic/quotes/<SYMBOLE>`, [`StompQuoteBroadcast.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/market/infrastructure/StompQuoteBroadcast.java)) ; le jeton est vérifié à la connexion STOMP ([`StompAuthorizationInterceptor.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/shared/infrastructure/websocket/StompAuthorizationInterceptor.java)).

### 6.4 Les calculs longs (jobs)

![Séquence d'un job](diagrammes/sequence-job.svg)

Un backtest ne bloque jamais une requête : `POST` crée un job et répond `202 Accepted` ; un processus séparé le prend avec `FOR UPDATE SKIP LOCKED`, de sorte que deux processus ne prennent jamais le même ([`repository.py`](../../libs/jobs/src/floorlight_jobs/repository.py), [`job_worker.py`](../../services/market-engine/app/workers/job_worker.py)). Pas de Celery : une table et une boucle suffisent ([ADR-002 D8](../decisions/ADR-002-architecture.md)).

### 6.5 Les événements internes

Dans core-api, les modules se préviennent par **événements** plutôt que par appels directs :
- **l'audit** (`AuditableAction`) est écrit **dans la même transaction** que l'action : l'action et sa trace sont validées ensemble, ou annulées ensemble ([`IdentityAudit.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/identity/application/IdentityAudit.java), [`AuditTrailRecorder.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/audit/application/AuditTrailRecorder.java)) ;
- **la revue du risque** suit chaque exécution (`TradeRecorded`, [`PostTradeReviewService.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/risk/application/PostTradeReviewService.java)) ;
- **la notification WebSocket** d'un ordre part **après le commit** (`OrderUpdated`, [`StompOrderNotifier.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/trading/infrastructure/StompOrderNotifier.java)) : le client n'est jamais prévenu d'une exécution annulée.

Spring Modulith enregistre les événements à traiter après le commit dans `event_publication` : rien n'est perdu si le service redémarre ([`V2__registre_des_evenements.sql`](../../services/core-api/src/main/resources/db/migration/V2__registre_des_evenements.sql)). Les services Python envoient leurs actions à auditer par une **boîte d'envoi** (table `audit_outbox`, envoi toutes les 2 s vers `/internal/v1/audit-events`, [`audit_delivery.py`](../../services/market-engine/app/services/audit_delivery.py)).

### 6.6 Et les webhooks ?

**Floorlight n'utilise aucun webhook** : aucun système extérieur n'envoie d'appel HTTP à Floorlight, et Floorlight n'en envoie à personne (aucune occurrence dans le code). Les mécanismes qui jouent ce rôle sont internes :

| Besoin | Mécanisme | Où |
|---|---|---|
| Pousser un prix ou une exécution au navigateur | WebSocket STOMP | §6.3 |
| Diffuser un prix entre services | Redis pub/sub | §6.3 |
| Prévenir d'autres modules de core-api | Événements Spring : audit dans la transaction, notifications après le commit (enregistrées) | §6.5 |
| Suivre un calcul long | Table `jobs` + événements Redis `jobs.events` | §6.4 |
| Recevoir les données externes | Interrogation planifiée (*polling*) : RSS toutes les 15 min, courbes chaque heure, cotations par paliers | §7 |

---

## 7. Les données et les API externes

Toutes les sources sont dans la table `data_sources` avec leur licence, et affichées sur l'écran qui les utilise. Les quatre natures d'un prix sont dans le code ([`quote.py`](../../services/market-engine/app/domain/quote.py)) et toujours affichées par un badge : **Réel différé**, **Calculé** (sur une courbe officielle), **Rejeu** (historique rejoué), **Simulé**.

| Source | Données | Fréquence et retard | Licence (résumé) | Lien officiel | Code |
|---|---|---|---|---|---|
| Yahoo Finance | Cotations des actions, indices, matières premières, devises ; historique journalier depuis 2007 | Par paliers : 60 s pour un instrument regardé, 3 min pour une place ouverte, 1 h fermée ; retard de 0 à 30 min selon la place | Usage personnel et pédagogique, jamais redistribué ; **masqué aux visiteurs**, à couper avant mise en ligne ([ADR-010](../decisions/ADR-010-sources-temps-reel.md)) | finance.yahoo.com | [`market_data_provider.py`](../../services/market-engine/app/services/market_data_provider.py), [`refresh_planner.py`](../../services/market-engine/app/domain/refresh_planner.py) |
| Banque centrale de Tunisie | Cours moyens des devises cotées en dinar ; taux directeur | Toutes les 5 min (cours quotidien) ; chaque heure (taux) | Usage personnel, source citée ; autorisation à demander avant mise en ligne | bct.gov.tn | [`bct_rates_provider.py`](../../services/market-engine/app/services/bct_rates_provider.py) |
| U.S. Treasury | Courbe des taux au pair, 1 mois à 30 ans | Chaque heure | Domaine public | home.treasury.gov | [`official_curve_collector.py`](../../services/market-engine/app/services/official_curve_collector.py) |
| BCE · Deutsche Bundesbank | Courbe AAA de la zone euro · courbe des titres fédéraux | Chaque heure | Réutilisation libre, source citée | data-api.ecb.europa.eu · bundesbank.de | [`history_download.py`](../../services/market-engine/app/services/history_download.py) |
| Fed de New York · INS Tunisie · Banque mondiale · EIA | Taux effectif des fonds fédéraux · inflation tunisienne · PIB, chômage, inflation des pays · stocks de pétrole | Chaque heure ; inflation mondiale une fois par jour | Conditions de chaque institution, citées ; Banque mondiale CC BY 4.0 | newyorkfed.org · ins.tn · worldbank.org · eia.gov | [`official_macro_sources.py`](../../services/market-engine/app/services/official_macro_sources.py), [`world_inflation_service.py`](../../services/market-engine/app/services/world_inflation_service.py) |
| BRI · OCDE · BCE | Taux directeurs, inflation, chômage, croissance | Téléchargement manuel (`task data:download`) | Réutilisation libre, source citée | stats.bis.org · oecd.org | [`macro_sources.py`](../../services/market-engine/app/services/macro_sources.py) |
| SEC EDGAR · filings.xbrl.org | Comptes publiés des sociétés (10-K, 20-F, ESEF) | Manuel | Informations publiques | sec.gov · filings.xbrl.org | [`fundamentals_sources.py`](../../services/market-engine/app/services/fundamentals_sources.py) |
| BEA · Eurostat · BNS · Fed · BCE · INS | Calendrier économique officiel | Une fois par jour | Conditions citées | voir le code | [`economic_calendar_sources.py`](../../services/market-engine/app/services/economic_calendar_sources.py) |
| Flux RSS (BCE, Fed, BoE, BoJ, BNS, Banque du Canada, BBC, Financial Times, BRI, AllAfrica, African Manager, Yahoo) | Titres, dates et liens (jamais le texte des articles) | Toutes les 15 min ; gardés 90 jours | Attribution exigée ; FT : ni archivage ni usage pour l'IA | voir la migration | [`0009`](../../services/market-engine/alembic/versions/), [`news_collector.py`](../../services/market-engine/app/services/news_collector.py) |
| Wikipédia · Wikidata | Composition des indices · ISIN, LEI, sites officiels (construction du catalogue) | Ponctuel | CC BY-SA 4.0 · CC0 | wikipedia.org · wikidata.org | [`catalogue_build/sources.py`](../../services/market-engine/app/services/catalogue_build/sources.py) |
| Natural Earth | Coordonnées des villes, contours de la carte | Statique | Domaine public | naturalearthdata.com | [`world-map.ts`](../../apps/web/src/features/home/utils/world-map.ts) |

**Simulé, et pourquoi.** Les 71 valeurs du TUNINDEX et les obligations tunisiennes n'ont pas de source réelle gratuite et autorisée : elles sont simulées et **étiquetées « Simulé »** ([ADR-016](../decisions/ADR-016-catalogue-de-500-instruments.md), [ADR-014](../decisions/ADR-014-donnees-officielles.md)). Les obligations américaines et européennes sont **calculées** sur les courbes officielles (Nelson-Siegel). Si une source tombe ou épuise son quota, ses instruments repassent au mode Simulé sans interruption ([`provider_health.py`](../../services/market-engine/app/domain/provider_health.py)). FRED n'est **pas** utilisé : ses conditions interdisent le stockage et l'entraînement de modèles ([ADR-020](../decisions/ADR-020-jeux-de-donnees-de-l-ia.md)).

**Les trois modes du moteur** ([`engine_settings.py`](../../services/market-engine/app/domain/engine_settings.py)), choisis par l'administrateur et toujours affichés : **Simulé** (modèles stochastiques), **Rejeu historique** (vitesse ×1 à ×1 000), **Réel différé** (par défaut).

---

## 8. La base de données

**Une base PostgreSQL 18, un schéma et un rôle par service** ([`01-schemas-and-roles.sh`](../../infra/postgres/init/01-schemas-and-roles.sh)) : chaque rôle ne voit que son schéma, donc **aucune jointure entre schémas n'est possible**. Les services se citent par identifiant (ex. `symbol`), sans clé étrangère.

| Schéma | Migrations | Tables | Contenu |
|---|---|---|---|
| `core` | Flyway, 78 fichiers, V1 à V81 ([`db/migration`](../../services/core-api/src/main/resources/db/migration/)) | 48 + 5 vues matérialisées | comptes, rôles, sessions, comptes reliés, portefeuilles, ordres, exécutions, risque, formation, concours, notifications, audit, glossaire, statistiques |
| `market` | Alembic, 52 fichiers ([`alembic/versions`](../../services/market-engine/alembic/versions/)) | 43 | places, instruments, bougies, paramètres des modèles, sources, données officielles, actualités, jobs, backtests, scénarios, Salle des jeux |
| `ai` | Alembic, 12 fichiers | 14 | modèles de tendance et de score, sentiments, signaux, recommandations, agent, jobs |
| `risklab` | Alembic, 9 fichiers | 11 | banques et leurs indicateurs, scénarios, stress tests, produits et études actuarielles, jobs |

![Schéma core, résumé](diagrammes/er-core.svg)

![Schéma market, résumé](diagrammes/er-market.svg)

**Partitionnement** :
- `core.executions` et `core.audit_logs` : une partition pour avant 2026, puis une par mois ([`V32`](../../services/core-api/src/main/resources/db/migration/V32__partitions_mensuelles.sql)) ;
- `market.candles` : une partition par année avant 2026, puis une par mois ([`0028`](../../services/market-engine/alembic/versions/0028_partitions_des_bougies.py)) ; mesuré : la lecture des clôtures reste à 15 ms au lieu de 546 ms avec 242 partitions mensuelles ;
- les mois à venir sont créés à l'avance, 3 mois de marge ([`MonthlyPartitions.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/shared/infrastructure/persistence/MonthlyPartitions.java), [`candle_repository.py`](../../services/market-engine/app/services/candle_repository.py)).

**Contraintes qui protègent** :
- **ajout seul** : un déclencheur refuse toute modification ou suppression du journal d'audit, des exécutions et du journal des liquidités ([`V4`](../../services/core-api/src/main/resources/db/migration/V4__journal_d_audit.sql), [`V11`](../../services/core-api/src/main/resources/db/migration/V11__portefeuilles.sql), [`V13`](../../services/core-api/src/main/resources/db/migration/V13__ordres_positions_executions.sql)) ;
- **idempotence des ordres** : `UNIQUE (owner_id, idempotency_key)` (V13) ;
- **une seule position ouverte** par instrument et portefeuille (index partiel unique) ;
- liquidités jamais négatives (`CHECK (cash >= 0)`).

**Rétention** (automatique et auditée quand elle touche core, [ADR-018](../decisions/ADR-018-base-de-donnees.md)) :

| Donnée | Effacée après | Code |
|---|---|---|
| Événements internes traités | 7 jours | [`CompletedEventPurge.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/shared/infrastructure/persistence/CompletedEventPurge.java) |
| Sessions expirées | 30 jours après expiration | [`ExpiredSessionPurge.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/identity/application/ExpiredSessionPurge.java) |
| Actualités | 90 jours | [`news_collector.py`](../../services/market-engine/app/services/news_collector.py) |
| Bougies en direct | 1 min : 7 j · 5 min : 60 j · 1 h : 2 ans · journalières gardées | [`candles.py`](../../services/market-engine/app/domain/candles.py) |
| Journal d'audit, exécutions, liquidités | jamais (ajout seul) | — |

---

### 8.1 Sauvegardes et restauration

**Pourquoi.** Le 04/11/2026, une réduction de la limite de disque de Docker Desktop a recréé un disque vide : tous les volumes ont été perdus, sans aucune sauvegarde. La plateforme a pu être reconstruite grâce aux migrations et aux jeux de données, mais pas ses données accumulées. Cet incident a fixé la règle : une sauvegarde doit vivre hors de Docker.

**Comment** ([ADR-031](../decisions/ADR-031-sauvegardes.md)). `task db:backup` écrit dans `backups/`, sur le disque du poste et hors de git : un `pg_dump` compressé par schéma, l'export de MLflow, un manifeste et les sommes de contrôle. Les 7 dernières sont gardées. Un service `backup` en sauvegarde une par jour tant que la plateforme tourne ; `task up` en prend une s'il existe une nouvelle migration, et les purges en prennent une avant d'agir.

**Deux garanties à défendre.** Les quatre schémas sont lus dans un même instantané PostgreSQL : la sauvegarde est cohérente entre services. La restauration remplace tout dans une seule transaction : un échec laisse la base intacte.

**La preuve.** `task db:restore:test` sauvegarde, vide la base, restaure, compare les comptes et le journal d'audit ligne à ligne, puis ouvre une vraie session et fait recalculer toute la chaîne d'audit par `core-api`. Ce test tourne aussi en CI.

**Limite honnête.** `backups/` est sur le même disque que Docker : il protège d'un effacement de Docker, pas d'une panne du poste.

## 9. Les modèles financiers et les formules

Chaque formule a sa fiche (définition, unité, source, test calculé à la main) dans [`docs/formules.md`](../formules.md) : **190 fiches** (relevé du 10/11/2026).

| Domaine | Ce qui est calculé | Fiches |
|---|---|---|
| Prix simulés | Mouvement brownien géométrique (actions), Merton à sauts (krachs), Ornstein-Uhlenbeck / Vasicek (taux, matières premières), courbe de Nelson-Siegel (obligations), chocs corrélés par décomposition de Cholesky | F-MKT-01 à 05 |
| Obligations | Prix d'une obligation à taux fixe, rendement actuariel, duration, DV01 | F-MKT-06, F-ANA-11, F-RSK-10 |
| Exécution | Fourchette, glissement en racine carrée de la taille, frais, exécution partielle, stops | F-TRD-04 à 07 ([`libs/execution-model`](../../libs/execution-model/)) |
| Portefeuille | Prix moyen pondéré, P&L réalisé et latent, change | F-TRD-08 à 12 |
| Risque | VaR et Expected Shortfall historiques, paramétriques et Monte Carlo ; Sharpe, Sortino, drawdown, bêta ; concentration (Herfindahl) ; feu de risque d'un ordre | F-RSK-01 à 13 |
| Analyse technique | SMA, EMA, RSI, MACD, Bollinger, ATR | F-ANA-01 à 05 |
| Stratégies | Momentum, rendement annualisé, backtest journalier sans biais d'anticipation, courbe en base 100 | F-STR-01 à 04 |

**Règles d'exactitude** ([`CLAUDE.md` §9](../../CLAUDE.md)) : montants en `BigDecimal` (Java, arrondi bancaire) et `Decimal` (Python), jamais en `float` ; 252 jours de bourse par an ; une VaR est un nombre positif (une perte) affiché avec son niveau et son horizon (« VaR 95 % à 1 jour »).

---

## 10. Sécurité

| Protection | Comment | Preuve |
|---|---|---|
| Mots de passe | Argon2id ; 12 caractères au moins, mots courants refusés | [`Argon2PasswordHasher.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/identity/infrastructure/Argon2PasswordHasher.java), [`PasswordPolicy.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/identity/domain/PasswordPolicy.java) |
| Jetons | JWT ES256 de 15 min ; rafraîchissement opaque à rotation, réutilisation détectée | §6.2 |
| Verrouillage | 5 échecs → compte verrouillé 15 min, e-mail d'alerte | [`application.yml`](../../services/core-api/src/main/resources/application.yml) |
| Double authentification | TOTP (RFC 6238), secret chiffré, rejeu d'un code refusé | [`Totp.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/identity/domain/Totp.java) |
| Rôles et permissions | Vérifiés par chaque service, à chaque appel ; refus audité | §3 |
| Chiffrement | AES-256-GCM des e-mails et secrets TOTP ; recherche par empreinte HMAC ; clés dans l'environnement, jamais dans le code | [`AesGcmFieldCipher.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/shared/infrastructure/security/AesGcmFieldCipher.java) |
| Journal d'audit | Ajout seul garanti par la base ; chaîne HMAC-SHA256 (chaque ligne contient l'empreinte de la précédente) ; vérification en un clic | [`AuditChain.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/audit/domain/AuditChain.java), [`AuditChainVerifier.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/audit/domain/AuditChainVerifier.java) |
| Limitation de débit | Seau à jetons Redis au gateway : 30 req/min par IP pour la connexion, 20 req/s par utilisateur pour l'API | [`application.yml` du gateway](../../services/gateway/src/main/resources/application.yml) |
| En-têtes | CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, TLS 1.2/1.3 | [`nginx.conf.template`](../../apps/web/nginx.conf.template) |
| SSRF | Les adresses de flux RSS saisies par l'admin : HTTPS, nom public, adresses privées refusées, même après redirection ; XML lu avec defusedxml | [`feed_address.py`](../../services/market-engine/app/domain/feed_address.py), [`news_collector.py`](../../services/market-engine/app/services/news_collector.py) |
| Idempotence | En-tête `Idempotency-Key` obligatoire sur un ordre : un double clic ne passe jamais deux ordres | [`OrderController.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/trading/api/OrderController.java) |
| Exports CSV | Formules de tableur neutralisées (CWE-1236), côté serveur et interface | [`CsvDocument.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/shared/CsvDocument.java), [`csv.ts`](../../apps/web/src/shared/lib/csv.ts) |
| Données personnelles | Export de toutes ses données, suppression du compte (anonymisation, journal conservé) | [`ProfileService.java`](../../services/core-api/src/main/java/tn/esprit/floorlight/identity/application/ProfileService.java) |

Décisions détaillées : [ADR-005](../decisions/ADR-005-securite-identite-audit.md).

![Journal d'audit : chaîne d'empreintes vérifiable](captures/13-admin-journal.jpg)

---

## 11. Design et ergonomie

Les règles sont dans [`docs/02-design-et-ux.md`](../02-design-et-ux.md) :
- **identité propre** : un seul accent, l'or du logo ; partie publique claire dans le registre Didone, application sombre (EXT-88) ; polices Bodoni Moda (titres), Atkinson Hyperlegible Next (texte) et Atkinson Hyperlegible Mono (chiffres tabulaires), gratuites et lisibles avec les accents français ([ADR-054](../decisions/ADR-054-typographie.md)) ;
- **clair et court** (lot C) : une idée par phrase, le détail à la demande ; en haut de chaque page, une ligne « À quoi sert cette page », vérifiée sur toutes les routes par un test ;
- **images réelles** : photographies et documents d'archives de l'histoire des marchés (Wikimedia Commons, domaine public ou CC0), en noir et blanc, à la place des icônes décoratives ; crédités sur la page des sources ;
- **un logo par instrument** : logo de la société, drapeau ou matière première, tirés de Wikidata et Wikimedia Commons avec leur licence et gardés en base ; une pastille à initiales sinon ([ADR-055](../decisions/ADR-055-logos-des-instruments.md)) ;
- **références de design en principes** : barre du haut en pilules, cartes défilantes, grilles de cartes, tableau de suivi avec mini-courbe, pied de page à colonnes, sans rien copier ni inventer ([ADR-056](../decisions/ADR-056-references-de-design.md)) ;
- **tokens** : toutes les couleurs sont des variables CSS, redéfinies pour le thème clair ([`tokens.css`](../../apps/web/src/styles/tokens.css)) ; leur contraste WCAG AA est vérifié par un test ([`tokens.test.ts`](../../apps/web/src/styles/tokens.test.ts)) ;
- **lisible par tous** : chaque terme financier a sa bulle « C'est quoi ? » (glossaire central) ; chaque graphique a une ligne « À retenir » ; une variation s'écrit toujours avec son signe et ▲ ▼, jamais par la couleur seule ;
- **mouvement mesuré** : animations courtes, coupées si l'utilisateur réduit les animations ;
- **accessibilité** : clavier, lecteurs d'écran, axe-core sur chaque écran dans les deux thèmes, aucun décalage de mise en page au chargement.

![Tableau de bord, thème clair](captures/05-tableau-de-bord-clair.jpg)

---

## 12. Technologies

Versions figées le 26/10/2026 ([ADR-001](../decisions/ADR-001-stack.md)).

| Technologie | Version | Rôle | Pourquoi ce choix |
|---|---|---|---|
| React + TypeScript + Vite | 19.3 · 6.0 · 8.3 | Interface | Typage strict, écosystème riche |
| TanStack Query · Zustand · zod | 5.105 · 5.0 · 4.6 | Données, état, validation | Cache et rechargement automatiques ; validation des formulaires |
| Tailwind CSS · Radix UI · Lucide | 4.3 · 1.8 · 1.61 | Style, composants accessibles, icônes | Tokens en variables CSS ; accessibilité incluse |
| TradingView Lightweight Charts · ECharts | 5.2 · 6.1 | Graphiques | Standard du trading (bougies) ; analytique |
| orval | 8.45 | Client API **généré** depuis OpenAPI | Aucun appel écrit à la main : interface et API ne divergent pas |
| Java (Temurin) · Spring Boot · Spring Modulith | 21 LTS · 4.1.2 · 2.1.2 | core-api | Transactions, sécurité, modules aux frontières vérifiées |
| Spring Cloud Gateway | 2025.1.4 | Gateway | Routage, JWT, débit, CORS |
| Python · FastAPI · uv | 3.14 · 0.162 · 0.13 | Services de calcul | Écosystème scientifique et IA |
| NumPy · pandas · SciPy · statsmodels | 2.5 · 3.1 · 1.18 · 0.15 | Calcul | Référence du domaine |
| scikit-learn · XGBoost · PyTorch · SHAP · LIME · chainladder | 1.9 · 3.4 · 2.14 · 0.54 · 0.2 · 0.10 | IA, XAI, actuariat (Phases 7–9) | Bibliothèques demandées par le sujet |
| PostgreSQL · Redis | 18.6 · 8.10 | Données, prix en direct, débit | Robuste, partitionnement natif · pub/sub rapide |
| Docker Compose · GitHub Actions · Prometheus · Grafana · MLflow | 29 · — · 3.13 · 13.2 · 3.17 | Exploitation | Gratuit, reproductible |
| JUnit · Testcontainers · pytest · Vitest · Playwright · axe-core | 6.0 · 2.0 · 9.1 · 5.0 · 1.64 · — | Tests | Vraies bases dans les tests ; vrai navigateur |

---

## 13. Qualité

**Tests automatisés** (comptés le 12/11/2026 sur le passage de `task check` du lot I, tous verts ; core-api, gateway et bibliothèques Python : comptes du 08/11/2026, depuis enrichis — Maven tourne en mode silencieux) :

| Partie | Tests | Outils |
|---|---:|---|
| core-api | 887 au 08/11, plus les tests des lots E à I (glossaire, analyse d'un ordre, guide de l'Arène, Dali) | JUnit 5, Testcontainers (vraie PostgreSQL et Redis), ArchUnit, Spring Modulith |
| gateway | 93 (12 classes) | JUnit 5, Testcontainers |
| market-engine | 1 423 | pytest, hypothesis, vraie PostgreSQL |
| ai-service · risk-lab | 256 · 299 | pytest |
| Bibliothèques Python partagées | 136 | pytest |
| Interface (composants et logique) | 1 532 | Vitest, Testing Library |
| Contrôles du dépôt | 36 | unittest : choix des jobs de la CI, traçabilité de la matrice, récit de `task seed`, nettoyage des données de test, fraîcheur du corpus de Dali |
| Parcours de bout en bout | 356 cas | Playwright, axe-core : 210 sur l'interface seule, 215 sur la **plateforme réelle** (certains tournent dans les deux modes) |
| **Total** | **au moins 5 018** | |

**Contrôles avant chaque commit** : `task check` lance linters (ESLint, Prettier, Ruff, mypy, Spotless), types, tous les tests et la construction ([`Taskfile.yml`](../../Taskfile.yml)). **Avant chaque fin de tranche** : les parcours réels sur la plateforme démarrée (`task test:e2e:stack`).

**CI GitHub Actions** ([`ci.yml`](../../.github/workflows/ci.yml)) : quatre jobs, *Interface web*, *Python* (par projet), *Java* (par service), *Plateforme réelle — images et parcours* (construit toutes les images, démarre la plateforme et rejoue les parcours). Un second flux vérifie chaque lundi que les liens officiels répondent ([`liens-officiels.yml`](../../.github/workflows/liens-officiels.yml)).

**Mesures de performance** : chaque lecture d'API doit rester sous **300 ms au 95e centile** ([`api-latency.spec.ts`](../../apps/web/e2e/api-latency.spec.ts)) et ne pas régresser de plus de 30 % ([`latency-budget.ts`](../../apps/web/e2e/latency-budget.ts)) ; les parcours mesurent aussi les tâches longues et les décalages de mise en page ([`rendering.ts`](../../apps/web/e2e/rendering.ts)). **Lighthouse** (`task lighthouse`, page d'accueil sur téléphone, médiane de trois passages, plateforme réelle, 08/11/2026) : performance **92** (93, 90, 92 ; cible 90), accessibilité **100** (cible 95), décalage de mise en page **0** (cible ≤ 0,1). La première mesure du jour donnait 86 et un décalage de 0,133 : la ligne « instruments cotés en ce moment, sur 1 105 » passait sur deux lignes à l'arrivée des chiffres ; corrigé et couvert par `home.spec.ts` (320, 390 et 412 px).

---

## 14. Où trouver quoi

```text
simulateur-salle-marche/
├── CLAUDE.md · PROMPTS.md · README.md   règles du projet, plan des phases, installation
├── Taskfile.yml · docker-compose.yml    commandes (task …) et services
├── docs/
│   ├── 00-cahier-des-charges-original.pdf   le sujet officiel
│   ├── 01-cahier-des-charges.md             les 160 exigences numérotées
│   ├── 02-design-et-ux.md                   les règles de design
│   ├── matrice-tracabilite.md               exigence → code → test → statut
│   ├── formules.md · decisions/ (52 ADR)    formules · décisions techniques
│   ├── journal-de-bord.md · planning.md     ce qui a été fait, quand
│   └── rapport/                             ce rapport, la présentation, la démonstration
├── apps/web/            interface React (src/features/<écran>, src/shared/ui, e2e/)
├── services/
│   ├── gateway/         porte d'entrée (Spring Cloud Gateway)
│   ├── core-api/        cœur métier Java (identity, trading, portfolio, risk, audit…)
│   ├── market-engine/   moteur de marché Python (api, domain, services, workers)
│   ├── ai-service/ · risk-lab/   services IA et stress testing (Phases 7–9)
├── libs/                execution-model, jobs, auth, observability, datasets (Python partagé)
├── infra/               PostgreSQL, Prometheus, Grafana
└── .github/workflows/   CI
```

Liens : [`apps/web/src/features`](../../apps/web/src/features/) · [`core-api`](../../services/core-api/src/main/java/tn/esprit/floorlight/) · [`market-engine/app`](../../services/market-engine/app/) · [`libs`](../../libs/) · [`docs/decisions`](../decisions/).

---

## 15. Installer et lancer en 5 commandes

Prérequis : Docker, Task, Node.js 26, Java 21, uv, mkcert ([`README.md`](../../README.md) §1).

```bash
git clone git@github.com:daliabidi03/floorlight.git && cd floorlight   # 1. récupérer le code (dépôt privé)
mkcert -install                                                        # 2. autorité HTTPS locale (une fois)
task up                                                                # 3. clés, certificat, images, démarrage
task seed                                                              # 4. comptes de démonstration
open https://localhost:5443                                            # 5. ouvrir Floorlight
```

`task up` crée `.env`, génère les clés de sécurité, construit les images et attend que chaque service soit en bonne santé (une dizaine de minutes la première fois). Comptes : §3.

---

## 16. Scénario de démonstration de 10 minutes

Le détail, minute par minute, avec les comptes et les adresses, est dans [`demo.md`](demo.md) ; une vidéo du parcours principal est dans [`demo.webm`](demo.webm).

1. **Accueil** (1 min) : les marchés en direct, la mention de chaque source, « Réservé aux inscrits » pour un visiteur.
2. **Inscription et connexion** (1 min) : un client crée son compte, confirme l'e-mail (Mailpit), se connecte.
3. **Marchés** (1 min 30) : filtres, recherche tolérante aux fautes, fiche de Coca-Cola.
4. **Ordre** (2 min) : coût estimé, feu de risque, exécution, notification en direct.
5. **Portefeuille et risque** (1 min 30) : positions, P&L, VaR 95 % à 1 jour.
6. **Stratégies** (1 min) : quatre stratégies comparées, même modèle d'exécution.
7. **Administration** (2 min) : utilisateurs (panneau de détail, export CSV), journal d'audit et vérification de la chaîne, paramètres de simulation.

---

## 17. Les 30 questions probables des professeurs

**Le projet et les choix**
1. *Pourquoi plusieurs services plutôt qu'une seule application ?* Java pour l'argent et les droits, Python pour le calcul et l'IA ; chaque service possède ses données. La complexité est contenue : une seule porte d'entrée, des contrats générés ([ADR-002](../decisions/ADR-002-architecture.md)).
2. *Pourquoi pas des microservices partout ?* core-api est un **monolithe modulaire** : ses modules ont des frontières vérifiées par des tests, sans le coût du réseau entre eux.
3. *Pourquoi Spring Boot 4.1 et Python 3.14 ?* Les versions précédentes n'avaient plus de correctifs de sécurité gratuits ([ADR-001](../decisions/ADR-001-stack.md)).
4. *Comment l'interface reste-t-elle cohérente avec l'API ?* Le client TypeScript est **généré** depuis les contrats OpenAPI : un changement d'API casse la compilation de l'interface.
5. *Pourquoi un modèle d'exécution unique ?* Pour qu'un backtest ou l'agent IA ne soient pas plus optimistes que le trading réel : mêmes frais, même glissement ([`libs/execution-model`](../../libs/execution-model/)).

**Les données**
6. *Les prix sont-ils réels ?* Oui quand une source gratuite et autorisée existe (Yahoo différé, BCT, courbes officielles) ; sinon simulés. Chaque prix porte un badge qui le dit.
7. *Pourquoi un visiteur ne voit-il pas les cours de Yahoo ?* Les conditions de Yahoo et de la BCT interdisent la rediffusion publique ([ADR-022 D1](../decisions/ADR-022-refonte-visuelle-2.md)).
8. *Que se passe-t-il si Yahoo tombe ?* Les instruments concernés repassent au mode Simulé, à partir du dernier prix réel ; nouvel essai 5 ou 15 minutes plus tard.
9. *Pourquoi la Bourse de Tunis est-elle simulée ?* Aucune source gratuite et autorisée des cours ; les 71 valeurs du TUNINDEX sont simulées et étiquetées.
10. *Comment le prix d'une obligation est-il calculé ?* Sur la courbe officielle du Trésor, de la BCE ou de la Bundesbank, ajustée par Nelson-Siegel (F-MKT-04, F-MKT-06).
11. *Gardez-vous le texte des articles ?* Non : titre, source, date et lien seulement, 90 jours.

**La finance**
12. *Pourquoi pas de `double` pour l'argent ?* Les nombres à virgule flottante ne représentent pas 0,10 exactement ; on utilise des décimaux exacts.
13. *Qu'est-ce que la VaR affichée ?* La perte qui n'est dépassée que 5 % des jours, sur un jour, calculée par simulation historique, paramétrique et Monte Carlo (F-RSK-02 à 04).
14. *Qu'est-ce que le feu de risque ?* Un score sur 100 qui compare la part de l'instrument et de sa classe avant et après l'ordre aux limites du portefeuille (F-RSK-11).
15. *Comment évitez-vous le biais d'anticipation dans un backtest ?* La décision est prise à la clôture du jour J avec les seules valeurs connues jusqu'à J, et exécutée à l'ouverture du jour suivant (F-STR-03) ; un test vérifie qu'aucune décision ne change quand les cours futurs changent ([`test_look_ahead.py`](../../services/market-engine/tests/domain/backtest/test_look_ahead.py)).
16. *Pourquoi 252 jours ?* C'est le nombre conventionnel de jours de bourse par an, utilisé pour annualiser.

**La sécurité**
17. *Où est stocké le jeton ?* Le jeton d'accès en mémoire (jamais dans le stockage du navigateur) ; le jeton de rafraîchissement dans un cookie inaccessible au JavaScript.
18. *Que se passe-t-il si un jeton est volé ?* Il expire en 15 minutes ; un jeton de rafraîchissement rejoué révoque toute la session.
19. *Comment prouvez-vous que le journal d'audit n'a pas été modifié ?* La base refuse toute modification ; et chaque ligne contient l'empreinte HMAC de la précédente : une ligne changée casse la chaîne, détectée par la vérification.
20. *Les e-mails sont-ils en clair ?* Non : chiffrés en AES-256-GCM, recherchés par empreinte HMAC.
21. *Un trader peut-il appeler une API d'administration ?* Non : chaque service vérifie la permission ; le refus est inscrit au journal.
22. *Pourquoi l'en-tête `Idempotency-Key` ?* Pour qu'un double clic ou une nouvelle tentative réseau ne passe jamais deux ordres.

**L'IA et la suite**
23. *Où est l'IA ?* Dans ai-service (prédiction de tendance, sentiment FinBERT, score des actifs, régimes et anomalies, recommandations, agent PPO) et risk-lab (stress testing, actuariat). Chaque modèle est comparé à une référence simple, entraîné en walk-forward, enregistré dans MLflow et expliqué (SHAP, LIME) ; le détail, modèle par modèle, est dans le [guide de compréhension](guide-comprehension.md) §5.
24. *Avec quelles données entraînerez-vous les modèles ?* Des jeux sourcés et autorisés (Fed H.15, BCE, Financial PhraseBank, FDIC, EBA, freMTPL2…), téléchargés localement, jamais versionnés ([ADR-020](../decisions/ADR-020-jeux-de-donnees-de-l-ia.md)).
25. *Que veut dire « banque non conventionnelle » ?* Une banque islamique ; le stress testing les compare aux banques conventionnelles, avec leurs spécificités (partage des pertes, pas d'intérêt) ([ADR-003](../decisions/ADR-003-banques-non-conventionnelles.md)).

**La qualité et l'organisation**
26. *Comment savez-vous que ça marche ?* 4 778 tests automatiques, dont des parcours complets sur la vraie plateforme, et une CI qui démarre toute la plateforme.
27. *Comment travaillez-vous seul sur un projet de cette taille ?* Une phase à la fois, des tranches verticales finies de bout en bout, un journal de bord et une matrice de traçabilité tenus à jour.
28. *Le site est-il accessible ?* Clavier, lecteurs d'écran, contrastes vérifiés par test, axe-core sur chaque écran dans les deux thèmes.
29. *Combien ça coûte ?* 0 € : outils et données gratuits ; la mise en ligne attend une solution gratuite ([ADR-006](../decisions/ADR-006-mise-en-ligne.md)).
30. *Qu'est-ce qui reste à faire ?* Le programme de la semaine du 10/11/2026 (EXT-56 à EXT-85 : prix réels, clarté du site, stress testing détaillé, Dali) et la mise en ligne, qui demande aussi les autorisations de la BCT et du CAS (§2 et §18).

---

## 18. Limites honnêtes et suite prévue

**Limites actuelles** (constatées le 08/11/2026) :
- **CI GitHub Actions** : minutes épuisées depuis le 05/11/2026 ; une vérification locale complète la remplace, notée au journal pour chaque fusion ([ADR-032](../decisions/ADR-032-ci-sobre-et-verification-locale.md)).
- **Données** : Yahoo Finance et la BCT servent un usage local ; une mise en ligne demanderait d'autres sources ou des autorisations ([ADR-010](../decisions/ADR-010-sources-temps-reel.md)). La Bourse de Tunis est simulée, faute de source autorisée ([ADR-034](../decisions/ADR-034-valeurs-de-marche.md)).
- **Crises d'avant 2007** : l'historique de la plateforme commence en 2007 ; 1929, 1987, 1997, 1998 et 2000 sont des scénarios simulés, calibrés sur les chiffres cités de l'époque et étiquetés « Simulé » ([ADR-047](../decisions/ADR-047-salle-des-jeux.md)).
- **Seuils pédagogiques à valider par l'encadrant** : filtre islamique (AAOIFI, norme 21), hypothèses du stress testing, verdict « robuste » ou « fragile ». Les pondérations du score de la Salle des jeux et la liste de suivi à 50 instruments ont été validées le 08/11/2026 ([ADR-047](../decisions/ADR-047-salle-des-jeux.md), [ADR-048](../decisions/ADR-048-finitions.md)).
- **Agent dans la Salle des jeux** : une partie compte 20 à 60 séances ; l'agent PPO du module Agent IA en demande 554 réelles, l'outil du joueur est donc un agent Q-learning entraîné à l'instant sur des histoires synthétiques, comparé à « rester investi ».
- **Changement de rôle** : il prend effet au prochain rafraîchissement du jeton (15 min au plus) ; la désactivation d'un compte, elle, coupe tout de suite.
- **Limitation de débit** : si Redis est arrêté, les requêtes passent (choix délibéré pour ne pas bloquer la plateforme).
- **Mise en ligne** (Phase 2B, NFR-11 à NFR-13) : en attente, coût 0 € imposé.

**Suite prévue** : relancer la CI sur `main` et sur chaque PR fusionnée en local dès le retour des minutes ; faire valider les seuils pédagogiques ; préparer la mise en ligne à 0 €.

---

## 19. Glossaire et liste des ADR

**Glossaire**

| Terme | Sens |
|---|---|
| ADR | *Architecture Decision Record* : une décision technique, ses options et ses raisons |
| Backtest | Test d'une stratégie sur l'historique des prix |
| Bougie (OHLCV) | Ouverture, plus haut, plus bas, clôture et volume d'une période |
| C4 | Méthode de diagrammes d'architecture par niveaux (contexte, conteneurs…) |
| Expected Shortfall (ES) | Perte moyenne des pires jours, au-delà de la VaR |
| Gateway | Porte d'entrée unique de l'API |
| Idempotence | Une même demande répétée n'a d'effet qu'une fois |
| JWT | Jeton signé qui prouve l'identité et les permissions |
| P&L | Gain ou perte (*profit and loss*), réalisé ou latent |
| STOMP | Protocole de messages au-dessus du WebSocket |
| VaR | Valeur à risque : perte qui n'est dépassée qu'avec une faible probabilité |
| XAI | IA explicable |

**Les 52 ADR** ([`docs/decisions/`](../decisions/)) :
[001 Versions de la stack technique](../decisions/ADR-001-stack.md) ·
[002 Architecture : un cœur Java modulaire, trois services Python de calcul, un gateway](../decisions/ADR-002-architecture.md) ·
[003 « Banques non conventionnelles » = banques islamiques (participatives)](../decisions/ADR-003-banques-non-conventionnelles.md) ·
[004 Socle technique de la Phase 1](../decisions/ADR-004-socle-technique.md) ·
[005 Sécurité, identité et journal d'audit](../decisions/ADR-005-securite-identite-audit.md) ·
[006 Mise en ligne : hébergement, Supabase, déploiement continu, SEO](../decisions/ADR-006-mise-en-ligne.md) ·
[007 Marchés et données](../decisions/ADR-007-marches-et-donnees.md) ·
[008 Interface guidée et glossaire central (étape A)](../decisions/ADR-008-interface-guidee-et-glossaire.md) ·
[009 Catalogue élargi, indices de référence et calendriers des places (étape B1)](../decisions/ADR-009-catalogue-elargi-et-calendriers.md) ·
[010 Sources des cotations réelles : Yahoo Finance et Banque centrale de Tunisie, Réel différé par défaut (étape B2)](../decisions/ADR-010-sources-temps-reel.md) ·
[011 Actualités : 12 éditeurs aux conditions vérifiées, thèmes, filtres et liens avec les instruments (étape B3)](../decisions/ADR-011-actualites-sources-et-filtres.md) ·
[012 Trading, portefeuilles et risque](../decisions/ADR-012-trading-portefeuille-risque.md) ·
[013 Identité visuelle, mouvement et « La planète des marchés » (étape 2)](../decisions/ADR-013-identite-visuelle-mouvement-planete.md) ·
[014 Données officielles : courbes de taux du jour et obligations calculées sur elles (étape 3)](../decisions/ADR-014-donnees-officielles.md) ·
[015 Page d'accueil signature : « Comment fonctionne une salle de marché » (étape B)](../decisions/ADR-015-page-accueil-signature.md) ·
[016 Catalogue d'au moins 500 instruments (étape D)](../decisions/ADR-016-catalogue-de-500-instruments.md) ·
[017 Clients de démonstration rejoués aux prix réels (étape E)](../decisions/ADR-017-clients-de-demonstration.md) ·
[018 Base de données : suivi des requêtes, partitions, index, statistiques (étape E2)](../decisions/ADR-018-base-de-donnees.md) ·
[019 Console d'administration : clients et performances, statistiques, supervision (étape E3)](../decisions/ADR-019-console-d-administration.md) ·
[020 Jeux de données de l'IA et du Risk Lab (étape 4)](../decisions/ADR-020-jeux-de-donnees-de-l-ia.md) ·
[021 Stratégies et backtesting, calculs longs](../decisions/ADR-021-strategies-et-backtesting.md) ·
[022 Refonte visuelle 2 : portail de marché, tableau de bord « verre », Marchés, administration](../decisions/ADR-022-refonte-visuelle-2.md) ·
[023 Académie et Arène](../decisions/ADR-023-academie-et-arene.md) ·
[024 Stratégies avancées de l'Académie](../decisions/ADR-024-strategies-avancees.md) ·
[025 Scénarios de marché jouables](../decisions/ADR-025-scenarios-de-marche.md) ·
[026 L'Arène : concours, défis et badges](../decisions/ADR-026-arene.md) ·
[027 Contenus pédagogiques et suivi des apprenants](../decisions/ADR-027-contenus-pedagogiques.md) ·
[028 IA des marchés et XAI](../decisions/ADR-028-ia-des-marches.md) ·
[029 Site public : se laisser découvrir sans compte](../decisions/ADR-029-site-public.md) ·
[030 Direction artistique « Verre et lumière »](../decisions/ADR-030-direction-verre-et-lumiere.md) ·
[031 Sauvegardes et restauration de la base](../decisions/ADR-031-sauvegardes.md) ·
[032 CI sobre en minutes et vérification locale temporaire](../decisions/ADR-032-ci-sobre-et-verification-locale.md) ·
[033 Page d'accueil premium](../decisions/ADR-033-accueil-premium.md) ·
[034 Valeurs de marché : quatre catégories, aucune valeur sans origine](../decisions/ADR-034-valeurs-de-marche.md) ·
[035 L'administrateur gère les données de marché, il ne les invente pas](../decisions/ADR-035-administration-des-donnees-de-marche.md) ·
[036 Tableau de bord « verre intelligent »](../decisions/ADR-036-tableau-de-bord-verre-intelligent.md) ·
[037 Stress testing bancaire](../decisions/ADR-037-stress-testing-bancaire.md) ·
[038 Module d'actuariat](../decisions/ADR-038-actuariat.md) ·
[039 Résultats des simulations et revue de l'audit](../decisions/ADR-039-administration-des-resultats.md) ·
[040 Fonctionnalités originales](../decisions/ADR-040-fonctionnalites-originales.md) ·
[041 Série de travaux du 07/11/2026 : décisions de tête](../decisions/ADR-041-serie-du-7-novembre.md) ·
[042 Accueil et Découvrir pour tout le monde](../decisions/ADR-042-accueil-et-decouvrir.md) ·
[043 Toutes les places boursières du monde](../decisions/ADR-043-places-du-monde.md) ·
[044 Gestion complète des utilisateurs](../decisions/ADR-044-gestion-des-utilisateurs.md) ·
[045 Portefeuilles d'exemple créés par `task seed`](../decisions/ADR-045-portefeuilles-d-exemple.md) ·
[046 Stratégies expliquées, face à l'incertitude, agent expliqué](../decisions/ADR-046-strategies-et-agent.md) ·
[047 La Salle des jeux](../decisions/ADR-047-salle-des-jeux.md) ·
[048 Finitions : tableau de bord au niveau de référence](../decisions/ADR-048-finitions.md) ·
[049 Lot 9 : reports de la série](../decisions/ADR-049-lot-9-reports.md) ·
[050 Série du 09/11/2026 : guide, thème, Salle des jeux administrée](../decisions/ADR-050-serie-guide-et-corrections.md) ·
[051 Connexion avec Google, Microsoft et Apple ; e-mails de sécurité](../decisions/ADR-051-connexion-sociale.md) ·
[052 Notifications, préférences, alertes de prix et annonces](../decisions/ADR-052-notifications.md) ·
[053 Prix réels au maximum](../decisions/ADR-053-prix-reels.md) ·
[054 Typographie](../decisions/ADR-054-typographie.md) ·
[055 Le logo de chaque instrument](../decisions/ADR-055-logos-des-instruments.md) ·
[056 Les références de design appliquées en principes](../decisions/ADR-056-references-de-design.md) ·
[057 Un stress testing qui s'explique lui-même](../decisions/ADR-057-stress-testing-qui-s-explique.md) ·
[058 Marchés expliqués](../decisions/ADR-058-marches-expliques.md) ·
[059 Trader expliqué](../decisions/ADR-059-trader-explique.md) ·
[060 Stratégies, Agent IA, Mes analyses et Modèles d'IA expliqués](../decisions/ADR-060-strategies-agent-analyses-modeles-expliques.md) ·
[061 Académie, Salle des jeux et Arène guidées](../decisions/ADR-061-academie-salle-des-jeux-arene-guidees.md) ·
[062 Dali, l'assistant du site, à 0 €](../decisions/ADR-062-dali-assistant-du-site.md)

# EXT-241 — Stabiliser Floorlight avant la soutenance

> Demande : [`docs/demandes/2026-11-25-ext241.md`](../demandes/2026-11-25-ext241.md) · Décisions : [ADR-108](../decisions/ADR-108-stabilisation-avant-soutenance.md) · Registre de la visite : [`docs/audit/ext241/visite.md`](../audit/ext241/visite.md) · Démonstration : [`docs/soutenance/`](../soutenance/).
>
> Aucune fonctionnalité nouvelle : ce qui était faux, incohérent, incomplet ou technique est corrigé ; la plateforme tient mieux la charge ; la démonstration est préparée.

## Ce que je dois savoir

- **Six PR fusionnées une à une** (#105 à #110). Chacune a eu sa mise en ligne conteneur par conteneur, une série réelle complète, la garde de provenance à 0 et Lighthouse. Le journal donne le commit vérifié de chacune (ADR-032).
- **Preuve finale** (§ 5) :
  - série complète d'un seul tenant : 315 sur 315, sans rejeu ;
  - Lighthouse : 90 ou plus sur les 18 pages, accessibilité 100 partout ;
  - budget de requêtes tenu, 0 réponse 429 ;
  - audit du site vert ;
  - Dali au-dessus de tous ses seuils.
- **Charge** (§ 3) : 30 sessions simultanées sans aucune erreur. Avant : 458 refus, 43 délais dépassés, 76 erreurs serveur.
- **Pas atteint, et pourquoi** (§ 6) : tableau de bord à 13 requêtes sur téléphone (cible 10), Lighthouse sous 95 sur 4 pages, courbe de performance à 1,8 s au p95 sous charge.
- **À faire vous-même avant la soutenance** :
  - suivre [`docs/soutenance/checklist-avant-soutenance.md`](../soutenance/checklist-avant-soutenance.md) ;
  - lancer `task demo:check` (il doit dire « prêt ») ;
  - ouvrir le tunnel VS Code (panneau Ports, port 5443, visibilité publique) ;
  - fermer les sessions accumulées des comptes de démonstration ;
  - ne pas lancer d'autre projet lourd sur la machine pendant la démonstration.
- **La démonstration** : [`docs/soutenance/scenario-demo.md`](../soutenance/scenario-demo.md), 15 minutes, quatre rôles, trois moments forts.

## 1. Partie A — La visite à regard neuf

### 1.1 Méthode

- **Script** ([`docs/audit/ext241/preuves/visite.mjs`](../audit/ext241/preuves/visite.mjs), Playwright) : 84 pages (les 73 routes de l'inventaire EXT-238 et les pages de détail : une fiche par classe d'actifs, une place, un portefeuille, un concours, une leçon, une évaluation, une partie de scénario, un apprenant, un résultat de stress test), chaque rôle qui y a accès (visiteur, débutant, trader, analyste, formateur, administrateur), à 1 440 et 390 px, et à 1 024 px pour les pages de travail : **455 visites**.
- **Contrôles par visite** : console, requêtes en 4xx, 5xx et 429, débordement, textes sous 12 px, axe dans le thème réel, titres sans contenu, valeurs techniques (codes, fuseaux bruts, UUID, dates ISO, noms de fichiers), mots anglais, texte à 1 s puis à 6 s. Analyse : [`analyse.py`](../audit/ext241/preuves/analyse.py).
- **États** : une seconde passe retient les réponses 8 s (chargement) puis répond 503 à tout sauf la session (erreur), dans le navigateur seulement, sur 46 écrans.
- **Regard neuf** : le sous-agent n° 1, qui n'a vu que les captures (108) et les textes (94 pages), a joué un membre du jury.
- **Machine** : un autre projet (simulateur iOS, émulateur Android, Maestro, `xcodebuild`) a porté la charge jusqu'à 357. Sous cette charge, un 504 sur le renouvellement de session a déconnecté l'analyste : défaut V-16, corrigé ; sa visite a été rejouée (72 visites) une fois la charge retombée.

### 1.2 Ce que la visite a trouvé

48 entrées au registre ([`visite.md`](../audit/ext241/visite.md)) : 5 P1, 25 P2, 18 P3 ; 33 confirmées, 1 suspectée (V-06), 7 conformes après vérification, 7 ouvertes avec leur raison. Les dix anomalies déjà vues (§ A.5 de la demande) sont toutes confirmées sauf V-06 (non reproduite, expliquée) et V-10 (calcul juste, libellé trompeur).

### 1.3 Les 15 anomalies les plus visibles par un jury

| Rang | Anomalie | P | Statut |
|---|---|---|---|
| 1 | 71 places ici, 62 là, ouvertes 15 ou 13 (V-01) | P1 | corrigé |
| 2 | 3 742 clients actifs pour 208 comptes (V-26) | P1 | corrigé |
| 3 | Phrases coupées au stress test (« …d'abord par. ») (V-28) | P1 | corrigé |
| 4 | « NYSE Composite · 503 composants » (V-29) | P1 | corrigé |
| 5 | Calcul de la VaR qui ne se retrouve pas à la main, « feu feu vert » (V-32) | P1 | corrigé |
| 6 | « Chaque commit vérifié » alors que la CI est suspendue (V-09) | P1 | corrigé |
| 7 | Un 504 sur le renouvellement déconnecte (V-16) | P1 | corrigé |
| 8 | Noms des places : sociétés, anglais, minuscules (V-02, V-04) | P2 | corrigé |
| 9 | Fuseaux bruts « America/Argentina/Buenos_Aires » (V-03, V-19) | P2 | corrigé |
| 10 | Le seul indice montré au visiteur est simulé, sans le dire (V-07) | P2 | corrigé |
| 11 | « Simulé » sur des portefeuilles valorisés aux cours réels (V-12, V-24) | P2 | corrigé |
| 12 | « La requête a échoué (code 504) », « Référence : a1240dc8-… » (V-17, V-18) | P2 | corrigé |
| 13 | « (ADR-010) », « (F-ADM-01) » à l'écran (V-35) | P2 | corrigé |
| 14 | « 0 instruments » avant défilement ; « 3 analyses » puis « 5 » (V-08, V-11) | P2 | corrigé |
| 15 | « À venir » avec des publications déjà sorties (V-44) | P2 | corrigé |

## 2. Partie B — Les corrections

### 2.1 PR `fix/ext241-donnees` (#105, fusionnée le 26/11/2026)

- **Un seul nombre de places** (V-01) : 62 places boursières partout où l'on parle de places, 71 « marchés » là où les changes et les contrats à terme comptent (planète, pastille de séance, tableau de bord).
- **Noms et fuseaux en français** (V-02, V-03, V-04, V-29) : migration 0055 de market-engine (réversible) ; « UTC−3, heure normale d'Argentine » au lieu de « America/Argentina/Buenos_Aires » ; l'indice de New York s'appelle « S&P 500 » (ses 503 composants).
- **Provenance juste** (V-10, V-12, V-24) : « Exécution simulée » sur un portefeuille valorisé aux cours réels ; un classement d'obligations le dit même vide.
- **Régressions trouvées sur `main` et corrigées** (ADR-108 D15) : 13 contrôles de densité de texte en échec depuis EXT-239 (Salle des jeux, Arène, Académie), et le corpus de Dali sans l'ADR-106. Les deux sont corrigés sur la forme seulement, sans seuil relâché.
- **Preuve** : série réelle 305 passés et 1 échec (« Frankfurt » devenu « Francfort », parcours corrigé, rejoué 1/1), budget de requêtes 8/8, garde de provenance à 0.

### 2.2 PR `fix/ext241-textes` (#106, fusionnée le 26/11/2026)

- **L'indice du visiteur** (V-07) : l'accueil dit, avant le chiffre, que le seul indice chiffré pour un visiteur est le TUNINDEX simulé, et pourquoi (licence du fournisseur des indices réels).
- **« À propos » dit vrai** (V-09) : « Chaque fusion vérifiée » ; l'intégration continue en ligne est suspendue depuis le 05/11/2026, et la vérification complète se fait sur la machine du projet (ADR-032).
- **Erreurs en français simple** (V-17, V-18) : plus de code HTTP ni d'identifiant à l'écran ; un bouton copie la référence pour le support.
- **Preuve** : vérifications à 0 ; série réelle 305 passés et 1 échec hors PR (Dali a cité le guide au lieu de la page, rejoué 3/3) ; budget 8/8 ; garde 0. Lighthouse sur /about : 86, comme l'image de `main` mesurée juste avant (86 et 88).

### 2.3 PR `fix/ext241-ecrans`

- **Aucun chiffre qui change avant l'heure** (V-08, V-11, V-22) : un compteur animé montre sa valeur exacte, jamais 0 ; « Mes analyses » et « À revoir » attendent que toutes leurs sources soient lues avant de donner un nombre.
- **Statistiques justes** (V-26) : l'administration s'ouvre sur les clients réels ; « Tous les clients » comptait les comptes créés par les parcours de test (3 742 pour 208).
- **Phrases entières** (V-28) : une ligne « À retenir » ne montre jamais une annonce sans sa réponse.
- **La VaR se refait à la main** (V-32) : la formule montre le quantile exact, 1,64485 ; « feu vert » n'est plus doublé.
- **Plus de référence interne à l'écran** (V-35) : « (ADR-010) », « (F-ADM-01) » retirés des textes montrés.
- **Libellés** (V-33, V-36, V-38, V-41, V-43, V-44, V-45) : « Cours : Or », « 10 000 de capital », obligations « calculées » en Réel différé, « Salle des jeux », « Voir mon concours » pour un inscrit, « À venir » sans publication déjà sortie, « Classe ou secteur ».
- **Clavier et lecteur d'écran** (V-13, V-14, V-19, V-20) : le nom lu d'une notification commence par son texte visible ; les tableaux défilants et les étapes du stress test se parcourent au clavier ; fuseau du profil en clair.
- **Défaut trouvé par les vérifications** : la nouvelle description du Réel différé dépassait 15 mots (contrôle de densité) ; elle est coupée en deux phrases, sans rien retirer.

### 2.4 Tests modifiés (aucun supprimé, affaibli ni sauté)

Chaque test modifié suit un libellé ou un comportement corrigé ; aucune attente n'a été relâchée.

| Test | Raison |
|---|---|
| `planet.test.ts`, `MarketsPlanet.test.tsx`, `DashboardPage.test.tsx` (planète), `e2e/planet.spec.ts`, `e2e/overlays.spec.ts`, `e2e/dashboard.spec.ts` (liste des marchés), `MarketsPulseCard.test.tsx`, `dashboard-text.test.ts` | la planète, la pastille de séance et le tableau de bord disent « marchés » (V-01, ADR-108 D1) |
| `HomePage.test.tsx` | « places boursières » dans la légende de la vidéo et le tableau de l'accueil (V-01) |
| `e2e/places.spec.ts` | la recherche trouve « NZX (Nouvelle-Zélande) » (nom de la place, migration 0055) |
| `CountUp.test.tsx` | la valeur exacte avant l'apparition, le compte part de 0 à l'apparition (V-08) |
| `Notifications.test.tsx`, `e2e/notifications.spec.ts` | le nom lu commence par le texte visible (V-13) |
| `states.test.tsx` | la référence d'une erreur se copie, elle ne s'affiche plus (V-18) |
| `StatisticsPage.test.tsx` | ajout : ouverture sur les clients réels, aucune référence interne (V-26, V-35) |
| `InstrumentChartCard.test.tsx`, `TradePage.test.tsx`, `e2e/markets.spec.ts` | « Cours : Airbus » (V-33) |
| `e2e/trading-floor.spec.ts` | la formule montre 1,64485 (V-32) |
| `RoleDashboards.test.tsx` | « Voir mon concours » quand l'apprenant est inscrit (V-43) |
| `HomeMarketBands.test.tsx` | horloge fixée avant l'heure du calendrier d'essai : « À venir » ne garde que ce qui n'est pas publié (V-44) |
| `ProfileOverview.test.tsx` | « Salle des jeux » (V-41) |
| `test_market_overview_integration.py`, `test_logos_integration.py`, `test_overview_logo.py` | adresse des logos `/logos/{s}` (AUD-11) ; nombre de places égal au registre (V-01) |
| `e2e/dashboard.spec.ts`, `e2e/site-audit.spec.ts` | la courbe se lit à l'approche : défilement avant lecture (AUD-13) |
| `GameRoomPage.test.tsx`, `e2e/game-room.spec.ts` | « Commencer le niveau 1 », « Continuer au niveau 2 », « Classement complet », « Réussir un niveau » en volet replié (règle n° 1, régression d'EXT-239) |
| `ArenaPage.test.tsx` | « Calcul du score » en volet replié, même contenu (règle n° 1) |
| `AiAgentPage.test.tsx`, `PortfoliosPage.test.tsx` | vérification explicite de l'en-tête au lieu d'une assertion de type (lint) |
| `PerformanceApiIntegrationTest.java` | ajout : la courbe est demandée hors transaction (pool PostgreSQL, AUD-21) |
| `InstrumentPage.test.tsx` | la carte du graphique s'appelle « Cours : … » (V-33) |
| `SimulationSettingsPage.test.tsx` | la description du Réel différé, coupée en deux phrases de 15 mots au plus (V-38) |
| `test_price_provenance.py` | la raison d'une action de Tunis se lit sans « ADR-010 » ; le test vérifie la raison elle-même (V-35) |
| `useInstrumentCatalogue.test.tsx`, `SidebarWatchlist.test.tsx`, `DeferredSection.test.tsx` | ajouts : catalogue lu après le premier affichage, pas de cotation lu sans attendre, cours d'une liste au bon format, attente bornée et squelette (AUD-12, AUD-13) |

## 3. Partie C — Performance sous charge (PR `perf/ext241-charge`)

### 3.1 La mesure

- **Écrans relevés** ([`infra/scripts/record-load-pages.mjs`](../../infra/scripts/record-load-pages.mjs), `task load:record`) : les requêtes GET que le navigateur envoie au premier affichage de chaque écran de travail (chargement complet de la page, défilement jusqu'en bas), logos compris — trader : tableau de bord, Marchés, fiche KO, Trader, Portefeuilles, Stratégies, Arène ; analyste : tableau de bord, Marchés, fiche, Stratégies, stress tests, Mes analyses ; formateur : tableau de bord, Marchés, fiche, Arène, Académie, Suivi des apprenants.
- **Charge** ([`infra/scripts/load-sessions.mjs`](../../infra/scripts/load-sessions.mjs), `task load:sessions`) : 30 sessions simultanées pendant 5 minutes (24 traders, chacun son compte, car le quota du gateway est par utilisateur ; 3 sessions d'analyste et 3 de formateur sur leurs comptes de démonstration). Chaque écran envoie ses requêtes six à la fois, comme un navigateur ; 3 à 6 s entre deux écrans ; les logos une fois par session (cache du navigateur).
- **Relevés** : p50, p95 et maximum par route ; réponses 429, 5xx et 504 ; journaux du gateway (504, 429) et de core-api et PostgreSQL (délais de connexion ou de requête) sur la fenêtre de mesure.
- **Machine** : mesures lancées sous une charge de 6 au plus sur 1 minute, rien d'autre de lourd en même temps.

### 3.2 Avant (plateforme de `main`, 25/11/2026, 22 h 51 – 22 h 57, charge 3,9 au départ)

30 sessions, 20 903 requêtes en 5 minutes :

| Constat | Avant |
|---|---|
| Réponses 429 | **458**, toutes sur les logos (quota par adresse IP du gateway, AUD-11) |
| Réponses 504 | **43** : 40 sur les signaux de l'IA (`/ai/market-signals/{s}`, p95 10 005 ms, AUD-21), 3 sur la performance |
| Autres 5xx | **76** réponses 500 sur 15 routes de core-api (portefeuilles, notifications, démarrage, positions…) |
| Délais PostgreSQL (core-api) | **155** lignes : « Connection is not available, request timed out after 2000ms (total=10, active=10, idle=0, waiting=31 à 35) » |
| Routes au p95 ≥ 1 s | **22** ; les pires : signaux 10 005 ms, performance 4 543 ms, pages du catalogue 2 600 à 2 900 ms, risque 2 761 ms |

Lecture : la courbe de performance était demandée à market-engine **dans** la transaction de lecture ; chaque appel (1 à 10 s sous charge) tenait une des 10 connexions du pool. Le pool plein, toutes les autres lectures de core-api attendaient 2 s puis répondaient 500. C'est un défaut de plus que ceux de l'audit EXT-238 : corrigé dans la même PR (la base est lue dans une transaction courte, market-engine est appelé ensuite ; test `theCurveIsAskedOnceTheDatabaseConnectionIsReleased`, qui échouait avant).

### 3.3 Après (plateforme de la PR, 26/11/2026, 6 h 29 – 6 h 34, charge 3,5 au départ)

Mêmes 30 sessions, mêmes écrans relevés, 24 415 requêtes en 5 minutes (17 % de plus qu'avant : moins d'attente, plus de pages parcourues) :

| Constat | Avant | Après |
|---|---|---|
| Réponses 429 | 458 | **0** |
| Réponses 504 | 43 | **0** |
| Autres 5xx | 76 | **0** |
| Délais PostgreSQL (core-api et PostgreSQL) | 155 | **0** |
| Routes au p95 ≥ 1 s | 22 (pire 10 005 ms) | **8** (pire 1 793 ms) |
| Signaux de l'IA, p95 | 10 005 ms | **14 ms** |
| Performance d'un portefeuille, p95 | 4 543 ms (p50 1 162) | **1 793 ms** (p50 12) |

Critères du lot 3 (feuille de route EXT-238) :

| Critère | Résultat |
|---|---|
| 3.1 — Premier chargement de Marchés : 1 requête sans jeton ; 0 × 429 sous 30 sessions | **Atteint** : 1 (19 avant) ; 0 × 429 (458 avant) |
| 3.2 — Tableau de bord ≤ 10 requêtes au premier écran | **Non atteint** : 13 sur téléphone, 15 à 1 440 px (14 et 15 avant). Le report de la courbe, de la répartition et du pouls fonctionne désormais (deux défauts trouvés et corrigés, voir ADR-108 D17) ; les 13 lectures restantes servent chacune un élément visible tout en haut, dont les cinq du parcours d'apprenant. Descendre à 10 demanderait de retirer un contenu demandé (règle D0) ou une nouvelle route qui les regroupe (aucune fonctionnalité nouvelle). |
| 3.2 — Lighthouse ≥ 95 sur /dashboard, /markets, /strategies, /ai-agent (médiane de 3) | **Partiel** : sur la plateforme de la PR (commit vérifié `e27f20c6`), tableau de bord 95, stratégies 98, Marchés 94 (83 avant : catalogue après le premier affichage, D17), Agent IA 93 ; mesure finale au § 5 |
| 3.3 — Performance et signaux < 1 s au p95 sous 30 sessions ; aucun 504 | **Signaux atteint** (14 ms), **aucun 504 atteint** ; **performance non atteinte** (1 793 ms) : la médiane est à 12 ms (cache du jour), le p95 vient des premiers calculs de la journée, un par portefeuille et par période, sur une machine qui porte toute la plateforme |

Les sept routes restantes au-dessus d'une seconde (risque, pages du catalogue, Mes analyses) ont une médiane de 180 à 515 ms : elles ralentissent quand market-engine et risk-lab partagent le processeur de la machine avec 30 navigateurs simulés. Aucune n'échoue.

### 3.4 Deux incidents de mise en ligne, et ce qu'ils ont changé

- **Disque de Docker plein** (26/11, 5 h 31) : l'image d'ai-service (PyTorch) n'a pas pu se déballer, faute de place dans le disque virtuel de 40 Go. Le service est resté sur son image précédente, sans interruption. Le cache de construction a été vidé (12,7 Go, cache seulement, aucun volume touché), puis la construction a repris. Depuis, le cache est vidé entièrement après chaque famille d'images.
- **Site arrêté environ 7 minutes** (26/11, de 5 h 38 à 5 h 45, la nuit) : la nouvelle règle Nginx des logos contenait « {0,19} » sans guillemets, et Nginx refusait de démarrer. Les parcours d'interface passent par le serveur de développement, pas par Nginx : ils ne pouvaient pas le voir. L'image précédente a été remise en service (`retour-ext241d`), l'expression mise entre guillemets, et un test de la CI (`test_nginx_template`) vérifie désormais chaque expression du modèle.

## 4. Partie D — Composants communs et critiques (PR `fix/ext241-composants`)

### 4.1 Composants communs, et les pages qui les utilisent

Relevé par `grep` dans `apps/web/src/features` : chaque composant touché sert presque toutes les pages de l'application (bouton : 25 dossiers de fonctionnalités et la coque ; champs : 19 ; tableaux : 18 ; volets repliés : 8 ; bougies : Marchés, portefeuilles, scénarios ; explication d'une décision : actuariat, Agent IA, portefeuilles, prédictions, stress tests). Les captures avant / après couvrent donc **toutes** les pages : la visite complète de la partie A (84 pages, chaque rôle, 1 440, 1 024 et 390 px) rejouée sur `main` (avant) puis sur la branche (après), avec les mêmes relevés (console, requêtes en échec, débordement, textes sous 12 px, axe).

| Composant | Défaut | Correction | Test |
|---|---|---|---|
| Bouton désactivé | se lisait « actif assombri » (opacité 50 %) | contour pointillé, texte atténué, taille inchangée | `button-styles.test.ts` |
| Champs et listes déroulantes | 16 px partout | 16 px sur téléphone (Safari ne zoome pas), 14 px dès 640 px | `field-size.test.tsx` |
| Graphique des bougies | couleurs et police de la partie publique (lues sur `<html>`) | jetons lus sur `<body>`, ceux de l'application | `chart-theme.test.ts` |
| Explication d'une décision | gris « désactivé », axe zéro peu visible, contributions positives sans signe | deux teintes de la palette des séries, axe marqué, valeurs toujours signées | `DivergingBars.test.tsx`, `ExplainCard.test.tsx` |
| Tableaux (journal) | aucun tri marqué ; titres sur deux lignes ; filet de la ligne choisie dans la cellule ; phrase à un mot par ligne | tri initial marqué ; titres sur une ligne ; filet au bord ; phrase de 16 rem au moins | `DataTable.test.tsx` |
| Filtres et volets (Mes analyses) | triangle du navigateur sur le dictionnaire | volet replié commun | `DetailedExport.test.tsx` |
| Onglets | onglets cachés sans signe visible sur fond sombre | fondu au bord | `Tabs.test.tsx` |
| Graphiques | graduations en 10 et 11 px | 12 px | `LineChart.test.tsx`, `chart-scale.test.ts` |
| Barre du haut (V-15) | « Salle de mar… / Tableau de bo… » | la recherche cède la place, l'emplacement se lit en entier | `e2e/responsive.spec.ts` |
| Deux bulles d'aide côte à côte (V-21) | zones de 40 px qui se chevauchent | 16 px entre elles | `Card` (axe `target-size`) |
| Barre latérale | liste collée au slogan, entrée à moitié cachée | filet sous la marque, fondu en bas | capture |

**Comparaison des deux visites** (26/11/2026 ; avant : `main` `249ce178`, 8 h 08 – 8 h 55 ; après : la branche, servie en aperçu de production devant la même plateforme, 9 h 21 – 10 h 08) :

| Relevé (455 visites) | Avant | Après |
|---|---|---|
| Erreurs ou avertissements de la console | 0 | 0 |
| Débordement horizontal | 0 | 0 |
| Textes visibles sous 12 px | 0 | 0 |
| Titres sans contenu, boutons sans nom, réponses 429 | 0 | 0 |
| Axe (WCAG 2.2 AA) | 3 | **2** : le chevauchement des bulles (V-21) a disparu ; reste le titre de l'accueil, mesuré pendant l'apparition de ses mots (opacité en transition) |
| Requêtes en échec | 9 | 10 : toutes des lectures de cours annulées par la navigation suivante (`ERR_ABORTED`) sur Marchés |
| Pages introuvables par lien (données) | 3 | 3 : aucune partie jouable, aucun stress test publié pour ces comptes |

Les captures brutes (avant et après, 455 chacune) restent hors du dépôt ; celles des trois écrans critiqués et de la barre du haut, en WebP : [`docs/captures/design/ext241-composants/`](../captures/design/ext241-composants/).

### 4.2 Les trois écrans restés sous 8

Critique par le sous-agent n° 3, qui ne voyait que les captures (1 440, 768 et 390 px, premier écran et page entière) et la grille ; cinq critères, seuil 8 sur chacun ; note retenue = la plus basse des trois largeurs. Deux itérations ont suffi (trois permises).

| Écran | Critère | Itération 1 | Itération 2 |
|---|---|---|---|
| Arène | Hiérarchie · Séparation · Lisibilité · Proportions · Action principale | 7,5 · 8,5 · 7,5 · 8 · 7,5 | **8 · 8,5 · 8 · 8 · 8** |
| Agent IA | Hiérarchie · Séparation · Lisibilité · Proportions · Action principale | 7 · 8 · 6,5 · 7 · 7,5 | **8 · 8 · 8 · 8 · 8** |
| Mes analyses | Hiérarchie · Séparation · Lisibilité · Proportions · Action principale | 7,5 · 7,5 · 7,5 · 7 · 8 | **8,5 · 8 · 8 · 8 · 8** |

Corrigé entre les deux itérations : le journal des décisions (une phrase à un mot par ligne à 768 px), « Entraîner » sous ses réglages, les colonnes latérales de l'Agent IA, le bouton principal de l'Arène sous 1 024 px, le résultat d'une prédiction en tête de son aperçu, les onglets coupés, les graduations à 12 px, la barre latérale. Après l'itération 2 : valeurs des tuiles alignées, fondu en haut de la barre latérale.

**Remarques gardées, règle D0 ou mesure :**

- *Agent IA sur une colonne, la performance avant la configuration* : la déplacer à l'arrivée de l'entraînement faisait sauter toute la page (décalage mesuré à 0,338) ; le critique l'a acceptée à l'itération 2.
- *Lien « Salle des jeux » en tête de l'Arène* : c'est l'emplacement commun des actions d'en-tête, sur toutes les pages.
- *Cadres du résumé de Mes analyses* : retirer le cadre aurait fait flotter les lignes du tableau.

**Petits défauts restants (aucun sous 8) :** la première date de l'axe du graphique des bougies coupée (dessinée par la bibliothèque du graphique) ; la légende de la courbe comparée et quelques en-têtes du tableau sur deux lignes à 1 440 px ; les libellés des contributions sur deux lignes à 768 px.

## 5. Preuve finale

Sur `main` `c8816bbf` (les cinq PR fusionnées), plateforme mise en ligne par la PR #109, 26/11/2026.

### 5.1 Série réelle complète, d'un seul tenant

Lancée à 11 h 29 sous une charge de 2,6 (attendue sous 4), sans rien d'autre en cours : **315 réussis, 0 échec, 0 rejeu** (41,4 min). Résultat brut du premier passage, sans aucun rejeu. Garde de provenance : **0**.

### 5.2 Lighthouse téléphone, médiane de 3

Chaque page avec le compte de son rôle, charge sur 1 minute attendue sous 4 avant chaque page. Les mesures se sont arrêtées à 13 h 01 : un autre projet de la machine a lancé un simulateur iOS (charge 235, 9,5 Go de mémoire d'échange). Elles ont repris à 13 h 11, sur machine calme. Le tableau de bord et Mes analyses, mesurés juste après la série sous une charge montante, ont été remesurés au calme (première mesure entre parenthèses).

| Page (compte) | Passages | Médiane | Accessibilité | CLS |
|---|---|---|---|---|
| `/dashboard` (trader) | 74, 96, 96 | **96** (84 : 65, 84, 95) | 100 | 0,002 |
| `/markets` (trader) | 69, 92, 94 | **92** | 100 | 0 |
| `/trade` (trader) | 68, 98, 95 | **95** | 100 | 0,020 |
| `/portfolios` (trader) | 71, 97, 95 | **95** | 100 | 0 |
| `/transactions` (trader) | 75, 96, 98 | **96** | 100 | 0 |
| `/strategies` (trader) | 73, 93, 97 | **93** | 100 | 0 |
| `/ai-agent` (trader) | 72, 94, 93 | **93** | 100 | 0 |
| `/my-analyses` (trader) | 80, 98, 97 | **97** (84 : 79, 84, 97) | 100 | 0 |
| `/structuring` (trader) | 81, 96, 98 | **96** | 100 | 0 |
| `/academy` (trader) | 80, 98, 98 | **98** | 100 | 0 |
| `/game-room` (trader) | 82, 98, 99 | **98** | 100 | 0 |
| `/arena` (trader) | 72, 96, 96 | **96** | 100 | **0,102** → corrigé, voir plus bas |
| `/stress-testing` (analyste) | 79, 99, 97 | **97** | 100 | 0,014 |
| `/actuarial` (analyste) | 73, 97, 97 | **97** | 100 | 0,076 |
| `/admin/users` (administrateur) | 80, 99, 99 | **99** | 100 | 0 |
| `/admin/audit-log` (administrateur) | 79, 98, 99 | **98** | 100 | 0 |
| `/admin/statistics` (administrateur) | 78, 96, 97 | **96** | 100 | 0 |
| `/` accueil (visiteur) | 91, 89, 90 | **90** | 100 | 0 |

Lecture :

- **Seuil de 90** : tenu sur les 18 pages.
- **Cible de 95** : atteinte sur 14 pages sur 18 ; Marchés 92, Stratégies 93, Agent IA 93 et l'accueil public 90 restent en dessous. Cause : le temps d'exécution du JavaScript sur un téléphone simulé 4 fois plus lent (AUD-12).
- **Accessibilité** : 100 partout.
- **Défaut trouvé par cette mesure : l'Arène.** Le décalage de mise en page valait 0,102, au-dessus de 0,1. Le bandeau « Ma participation » arrivait après le squelette de la liste des concours et la poussait de 200 px sur téléphone. La PR #109 mesurait 0, parce que la liste était arrivée avant la première peinture. Corrigé dans la dernière PR, avec un test qui échouait avant : la place du bandeau est réservée pendant la lecture. Décalage mesuré ensuite : 0,001.

### 5.3 Requêtes au premier affichage, par rôle

Chaque écran du rôle chargé en entier (`infra/scripts/measure-requests.mjs`) :

| Rôle | Écrans | Le plus lourd (premier affichage) | Connexion → tableau de bord | 429 | Erreurs |
|---|---|---|---|---|---|
| Trader | 13 | 15 (tableau de bord) | 18 | 0 | 0 |
| Analyste | 11 | 11 (Marchés) | 11 | 0 | 0 |
| Formateur | 9 | 11 (Marchés) | 9 | 0 | 0 |
| Administrateur | 30 | 11 (tableau de bord) | 13 | 0 | 0 |

Le budget de 15 requêtes au premier affichage d'un écran (ADR-094) est tenu. Le tableau de bord du trader y est exactement. Le chemin de connexion du trader en fait 18 : il ajoute les lectures faites une fois à l'ouverture de la session. Ce chiffre est le même dans toutes les mesures depuis la PR #105.

### 5.4 Audit complet du site

`task audit:site` (chaque page de chaque rôle, liens, textes, axe dans le thème réel de chaque espace, quatre largeurs) : **4 réussis sur 4**, 12,6 min.

### 5.5 Évaluation de Dali

`DaliEvaluationIntegrationTest`, seuils inchangés : **6 jeux réussis sur 6**.

| Jeu de questions | Questions | Réussite | Seuil | Marge |
|---|---|---|---|---|
| Principal | au moins 80 | 100,0 % | 97 % | +3,0 points |
| Contrôle | 30 | 100,0 % | 93 % | +7,0 |
| Inédit 1 | 15 | 100,0 % | 93 % | +7,0 |
| Inédit 2 | 30 | 86,7 % | 80 % | +6,7 |
| Inédit 3 | 20 | 90,0 % | 75 % | +15,0 |
| Rôles (ce qu'un rôle ne doit pas lire) | 12 | 100,0 % | 100 % | 0 (exigence absolue) |


## 6. Ce qui reste ouvert, et pourquoi

| Point | Pourquoi il reste | Que faire le jour J |
|---|---|---|
| Tableau de bord à 13 requêtes sur téléphone (cible 10, budget 15 tenu) | chaque lecture restante sert un contenu visible en haut ; descendre à 10 demanderait de retirer un contenu demandé (règle D0) ou d'ajouter une route qui les regroupe (aucune fonctionnalité nouvelle dans cette mission) | rien |
| Performance d'un portefeuille à 1 793 ms au p95 sous 30 sessions (12 ms en médiane) | les premiers calculs de la journée, un par portefeuille et par période, sur une machine qui porte toute la plateforme | ouvrir chaque portefeuille de la démonstration une fois le matin |
| Lighthouse sous 95 sur 4 pages sur 18 (Marchés 92, Stratégies 93, Agent IA 93 ; accueil public 90) | le seuil de 90 est tenu partout ; la cible de 95 demanderait de découper encore le premier affichage (AUD-12) | rien |
| Le rapport hebdomadaire garde sa connexion à PostgreSQL pendant son calcul (ADR-108 D16) | une seule demande à la fois, peu fréquente ; la changer touchait la cohérence du rapport | ne pas lancer de rapport pendant une démonstration chargée |
| Dali a cité une fois le guide au lieu de la page pendant une série (PR #106) | l'évaluation de Dali reste au-dessus de tous ses seuils (§ 5.5) ; la source choisie varie selon la formulation | poser les questions du scénario, déjà vérifiées |
| Un indice affiché dans la devise de sa place, pas en points (V-34) | le format d'un indice touche toutes les listes de cours | ne pas montrer la fiche d'un indice |
| La provenance sous le graphique d'une fiche cite les sources du mode, pas celles de l'instrument (V-46) | provenance par instrument : travail de fond, hors de cette mission | parler de la provenance depuis la pastille du prix, qui est juste |
| La ligne de provenance d'une obligation parle de la courbe, pas du prix calculé (V-39) | même travail de fond que V-46 | dire que le prix est calculé à partir de la courbe officielle |
| « Trader », « Apprenant », « client » pour un même compte (V-42) | « Apprenant » est le libellé du rôle, « client » le type de compte : deux notions | l'expliquer à l'oral si on le demande |
| Sessions accumulées sur les comptes de démonstration (V-30) | ouvertes par les séries de parcours | les fermer depuis le profil la veille (liste de contrôle) |
| Césure d'un très grand titre sur le stress testing (V-47) | césure automatique du navigateur sur un mot long | rien |
| CI en ligne suspendue faute de minutes (ADR-032) | vérification locale complète à chaque fusion, notée au journal | relancer la CI sur `main` dès le retour des minutes |

## 7. Questions probables du jury

1. **« Comment savez-vous que la plateforme tient la charge d'une classe ? »** Un test de charge de 30 sessions pendant 5 minutes, sur les écrans que chaque rôle ouvre vraiment, mesuré avant et après (§ 3). Avant : 458 refus pour quota, 43 délais dépassés, 76 erreurs serveur. Après : aucun.
2. **« Quelle était la cause des erreurs sous charge ? »** La courbe de performance était demandée à market-engine pendant que core-api tenait une connexion à la base. Les 10 connexions étaient prises, les autres lectures attendaient puis échouaient. La base est maintenant lue d'abord, la connexion rendue, puis market-engine est appelé (test qui échouait avant).
3. **« Pourquoi les logos passaient-ils par l'API ? »** Pour la sécurité et la simplicité au départ. Sous charge, ils consommaient le quota du gateway. Ils sont maintenant servis par Nginx depuis un cache partagé, hors du quota.
4. **« Comment avez-vous trouvé les anomalies ? »** Une visite automatique de 84 pages avec chaque rôle et trois largeurs (451 visites), puis un regard neuf : un relecteur qui ne voyait que les captures et les textes, comme un membre du jury (§ 1).
5. **« Une donnée affichée peut-elle être inventée ? »** Non. Chaque valeur est officielle, en cotation différée, calculée à partir d'une source officielle, ou simulée et étiquetée (ADR-034). La garde de provenance vérifie après chaque série qu'aucun ordre n'a été exécuté à un prix d'un autre mode : 0 à chaque fusion.
6. **« Que se passe-t-il si une source de prix tombe pendant la démonstration ? »** Le moteur repasse au mode Simulé pour cette source, et l'interface l'affiche (« Simulé »). Rien n'est présenté comme réel.
7. **« Pourquoi certains objectifs ne sont-ils pas atteints ? »** Ils sont listés au § 6 avec leur raison. Exemple : passer le tableau de bord à 10 requêtes aurait demandé de retirer un contenu demandé ou d'ajouter une fonctionnalité, ce que la mission interdisait.
8. **« Comment évitez-vous les régressions ? »** Avant chaque fusion : lint, types, tests unitaires et d'intégration, parcours d'interface, mise en ligne conteneur par conteneur, série réelle complète sur la plateforme, garde de provenance et Lighthouse (journal, ADR-032).
9. **« Qu'avez-vous fait quand une mise en ligne a cassé le site ? »** L'image précédente, étiquetée avant chaque mise en ligne, a été remise en service. Puis la cause a été corrigée, et un test de la CI l'empêche de revenir (§ 3.4).


# Visite complète du site à regard neuf (EXT-241, partie A)

Visite du 25/11/2026 sur la plateforme réelle (`https://localhost:5443`, `main` après la PR #104), par
[`preuves/visite.mjs`](preuves/visite.mjs) (Playwright) et [`preuves/analyse.py`](preuves/analyse.py) :
84 pages de [`preuves/pages.json`](preuves/pages.json) (les 73 routes de l'inventaire EXT-238 et les pages
de détail), chacune avec chaque rôle qui y a accès (visiteur, débutant, trader, analyste, formateur,
administrateur), à 1 440 et 390 px, et à 1 024 px pour les pages de travail. Puis une passe des états
(chargement retenu 8 s, réponse 503 simulée dans le navigateur, jamais sur la plateforme) et la lecture
d'un sous-agent « membre du jury » qui n'a vu que les captures et les textes.

Contrôles automatiques par page, rôle et largeur : console (erreurs, avertissements), requêtes en 4xx,
5xx et 429, débordement horizontal, textes visibles sous 12 px, axe (WCAG 2.2 AA) dans le thème réel
de la page, titres sans contenu, valeurs techniques (`undefined`, `NaN`, codes d'énumération, fuseaux
bruts, noms de fichiers, UUID, dates ISO), mots anglais, et le texte relevé à 1 s puis à 6 s (chiffres
qui changent après le premier affichage). Chaque constat automatique a été relu à la main avant
d'entrer ici ; les faux positifs sont à la fin.

Priorités : **P0** faux ou dangereux pour la démonstration · **P1** un jury le relève à coup sûr ·
**P2** visible, abîme la confiance · **P3** finition.
Statuts : **Confirmé** (reproduit) · **Suspecté** (vu une fois, non reproduit) · **Conforme** (vérifié
juste) · **Corrigé (commit, preuve)** · **Ouvert** (raison donnée).

## Registre

| ID | Page · rôle · largeur | Ce qu'on voit | Ce qu'on devrait voir | Preuve | P | Statut |
|---|---|---|---|---|---|---|
| V-01 | `/`, `/discover` · visiteur · toutes ; `/markets/places` · tous | « 71 places » (accueil, « Découvrir ») ; « 62 places » (page des places) ; « 43 sur 71 » ouvertes contre « 34 » au même moment | un seul nombre de places, ou une phrase qui dit la différence | `/public/figures` comptait les 71 marchés du catalogue (dont changes, emprunts d'État, pupitres de l'ICE et du CBOT) ; `/public/place-registry` les 62 places boursières (relevé API du 25/11, 20:30) | P1 | Corrigé (`293260e0`, `f8fea223` (PR #105) ; tests `DashboardPage.test.tsx`, `planet.spec.ts`) |
| V-02 | `/discover` (planète), `/markets/places` · tous · toutes | Lisbon, Mexico City, Moscow, Riyadh, Singapore, Vienna, Warsaw, København, Manila, Nur-Sultan au milieu de Francfort, Londres, Séoul | des noms français ; Astana (nom depuis 2022) | textes `decouvrir-visiteur-1440`, `places-public-visiteur-1440` ; colonnes `city` de `market.place_registry` et `market.markets` | P2 | Corrigé (`293260e0` (PR #105, migration 0055) ; tests `game-room.spec.ts`, `places.spec.ts`) |
| V-03 | `/markets/places`, `/markets/places/:mic`, horaires d'une fiche · tous · toutes | « America/Argentina/Buenos_Aires », « Asia/Almaty », « (votre fuseau : Africa/Tunis) » | « UTC−3, heure normale d’Argentine » | analyse automatique : « fuseau brut » sur les pages des places (8 fuseaux différents) | P2 | Corrigé (`293260e0` (PR #105) ; test `planet.spec.ts`) |
| V-04 | `/markets/places` · tous · toutes | XNYS « Intercontinental Exchange, Inc. », XTKS « Japan Exchange Group, Inc. », « nuam exchange » ×3, « Bolsa DE Madrid », « TMX Group Limited », « Wiener Boerse AG » | un seul nom par place, celui de la place, le même que sur Marchés (« New York Stock Exchange », « Bourse de Tokyo ») | 19 places liées au catalogue nommées autrement que sur Marchés (comparaison `place-registry` / `places`) | P2 | Corrigé (`293260e0`, `e22618b9` (PR #105) ; test `places.spec.ts`) |
| V-05 | `/discover` (planète, « Places ouvertes par ville ») · visiteur · 1 440 | Buenos Aires « 0/1 » entre des villes à « 1/1 » | les villes ouvertes d'abord, puis celles en pré-ouverture | tri `liveCityChips` : par nombre de places seulement ; Buenos Aires était en pré-ouverture | P3 | Corrigé (`b40d442a` (PR #107) ; test `CountUp.test.tsx`) |
| V-06 | `/markets` · visiteur · 1 440 | « Ouverts maintenant : 1 056 » puis 313 quelques secondes plus tard (relevé du 25/11 dans la demande) | le nombre une fois l'état des places connu | non reproduit le 25/11 à 20:40 : 569 à 1 s et à 6 s (`marches-public-visiteur-1440.1s/6s`). 1 056 = tous les instruments négociables : ce que compte le serveur quand les horaires sont ignorés, ce que fait une série réelle | P2 | Non reproduit, expliqué (ADR-108 D4) |
| V-07 | `/` (« Résumé des marchés ») · visiteur · toutes | le seul indice chiffré est le TUNINDEX simulé et synthétique, en tête, puis « S&P 500 … visible après connexion » | une phrase qui dit pourquoi, avant l'indice simulé | texte `accueil-visiteur-1440` | P2 | Corrigé (`ebc5bdca` (PR #106) ; test `AboutPage.test.tsx`) |
| V-08 | `/` · visiteur · toutes | « 0 instruments », « 0 leçons » tant qu'on n'a pas fait défiler | la vraie valeur ; un compte animé seulement avec le mouvement accepté | `CountUp` mettait 0 au montage, avant l'apparition du bloc | P2 | Corrigé (`b40d442a` (PR #107) ; test `CountUp.test.tsx`) |
| V-09 | `/about` · visiteur · toutes | « Chaque commit vérifié » | la vérité : CI en ligne suspendue depuis le 05/11/2026, vérification locale complète à chaque fusion (ADR-032) | texte `a-propos-visiteur-1440` | P1 | Corrigé (`ebc5bdca` (PR #106) ; test `AboutPage.test.tsx`) |
| V-10 | `/` · visiteur · toutes | « Plus fortes baisses : aucune baisse mesurée aujourd'hui » à côté d'une liste de hausses | une liste juste, qui dit sa population | calcul juste : le visiteur ne voit bouger que 29 obligations (courbes officielles), toutes en hausse le 25/11 (`/public/overview/movers`) ; le titre ne disait « des obligations » que pour une liste non vide | P3 | Corrigé (`293260e0` (PR #105)) |
| V-11 | `/my-analyses` · débutant · 1 440 | « 3 analyses » à 1 s, « 5 analyses » à 6 s | le nombre une fois toutes les listes lues | `mes-analyses-debutant-1440.1s/6s` | P3 | Corrigé (`b40d442a` (PR #107)) |
| V-12 | `/portfolios`, `/portfolios/:id`, `/transactions`, `/arena` · trader · toutes | badge « Simulé » (terme « prix simulé ») sur des portefeuilles valorisés aux cours réels différés | « Exécution simulée » (Trader et Stratégies le disent déjà) | captures `portefeuilles-trader-1440`, `arene-trader-1440` | P2 | Corrigé (`bb1a5d1b` (PR #105) ; test `PortfoliosPage.test.tsx`) |
| V-13 | `/notifications`, cloche · tous · toutes | axe `label-content-name-mismatch` : le lien se lit « Trader · Vous · Achat… » alors qu'il montre « Achat… » | le nom lu commence par le texte visible (WCAG 2.5.3) | axe, `notifications-trader-1440` et `-390` | P2 | Corrigé (`bd13b72e` (PR #107) ; parcours `notifications.spec.ts`) |
| V-14 | `/academy/scenarios/runs/:id` · trader · 390 | axe `scrollable-region-focusable` : deux tableaux qui défilent ne se prennent pas au clavier | régions nommées, atteignables au clavier | axe, `partie-scenario-trader-390` | P2 | Corrigé (`bd13b72e` (PR #107) ; axe à 0 sur la visite du 26/11) |
| V-15 | `/dashboard` · trader · 1 440 | l'emplacement de la barre du haut est coupé : « Salle de mar… / Tableau de bo… » | « Salle de marché / Tableau de bord » en entier, comme sur les autres pages | capture `tableau-de-bord-trader-1440` | P3 | Corrigé (`eefbf0eb` (PR fix/ext241-composants) ; parcours `responsive.spec.ts`) |
| V-16 | toutes les pages · analyste · toutes | sous la charge de la machine, `/auth/refresh` répond 504 : la session se ferme, toutes les pages suivantes renvoient à la connexion | une erreur passagère est réessayée ; la session n'est jamais fermée par un 504 | visite : 48 visites de l'analyste redirigées vers `/login` à partir de `/strategies` ; `session-refresh.ts` prenait toute réponse non réussie pour un refus | P1 | Corrigé (`3e6d6282` (PR #108) ; test `session-refresh.test.ts`) |
| V-17 | écrans en erreur · tous · toutes | « La requête a échoué (code 504). Réessayez. » | la cause en mots, sans code HTTP | `tableau-de-bord-instructeur-1440` (suivi de la classe en 504 sous charge) | P2 | Corrigé (`ad393ba1` (PR #106) ; test `problem.test.ts`) |
| V-18 | écrans en erreur · tous · toutes | « Référence : a1240dc8-4279-4047-843b-7d385ee01eb4 » | aucun identifiant technique affiché ; la référence reste utile au support | même capture | P2 | Corrigé (`ad393ba1`, `85880307` (PR #106) ; test `states.test.tsx`) |
| V-19 | `/profile` (préférences) · tous · toutes | le choix du fuseau liste « Africa/Algiers », « Europe/Warsaw »… | des fuseaux lisibles | analyse automatique : « fuseau brut » sur les 12 visites de `/profile` | P3 | Corrigé (`e71897bb` (PR #107)) |
| V-20 | `/stress-testing` · admin · 390 | axe `scrollable-region-focusable` (`.pb-1`) | la zone qui défile se prend au clavier | axe, `stress-tests-admin-390` | P2 | Corrigé (`e71897bb` (PR #107) ; axe à 0 sur la visite du 26/11) |
| V-21 | cartes à deux bulles d'aide (partie de scénario…) · trader · 390 | axe `target-size` : deux zones de 40 px qui se chevauchent | des zones qui ne se chevauchent pas | axe, `partie-scenario-trader-390` | P2 | Corrigé (`af34d263` (PR fix/ext241-composants) ; axe `target-size`) |
| V-22 | `/dashboard` · admin · 1 440 | « À revoir : 3 sources » à 1 s, « 5 sources » à 6 s | le nombre une fois toutes les sources lues | `tableau-de-bord-admin-1440.1s/6s` | P3 | Corrigé (`e71897bb` (PR #107) ; test `DashboardPage.test.tsx`) |
| V-23 | `/admin/supervision` · admin · toutes | « 1 flux sur 74 en échec : AFRICAN_MANAGER_FR. » | le nom du flux | texte `admin-supervision-admin-1440` | P3 | Corrigé (`12df3aee` (PR fix/ext241-composants) ; test `test_news_heartbeat.py`) |
| V-24 | `/ai-agent` · trader · toutes | badge « Simulé » sur un agent qui s'entraîne sur des cours historiques réels | « Exécution simulée », comme V-12 | capture `agent-ia-trader-1440` | P2 | Corrigé (`4a3b72e8` (PR #105) ; test `AiAgentPage.test.tsx`) |

<!-- La suite du registre : visite complète et regard neuf. -->

### Constats du regard neuf (sous-agent n° 1, captures et textes seuls)

Le membre du jury fictif a lu les 94 pages (94 textes, 108 captures). Il retrouve V-01 à V-24 et ajoute ce qui suit ; chaque point a été vérifié sur la plateforme ou dans le code avant d'entrer ici.

| ID | Page · rôle · largeur | Ce qu'on voit | Ce qu'on devrait voir | Preuve | P | Statut |
|---|---|---|---|---|---|---|
| V-25 | `/dashboard` contre `/arena/competitions/:id` · trader · 1 440 | « 1er sur 5 » au tableau de bord, « 2e sur 5 » sur la page du concours | le même rang au même instant | lus à 9 min d'écart (20:50 et 20:59) ; trader −0,01 pt, débutant 0,00 pt : ils s'échangent la place au fil des cours ; la page du concours est cohérente avec son propre tableau | P3 | Conforme |
| V-26 | `/admin/statistics` · admin · toutes | « Clients actifs sur 30 jours : 3 742 » pour 208 comptes à la page des utilisateurs | les clients réels par défaut | la page s'ouvrait sur « Tous les clients », comptes des parcours automatiques compris | P1 | Corrigé (`b1000b1d` (PR #107) ; test `StatisticsPage.test.tsx`) |
| V-27 | `/portfolios/:id` · trader · 1 440 | VaR de la ligne KO 484,71 USD au-dessus de celle du portefeuille (416,74 USD) qui ne contient qu'elle et des liquidités ; volatilité 4,9 % ≠ 19,1 % × 29,3 % | — | conforme : la ligne est mesurée à sa valeur d'aujourd'hui ; le portefeuille rejoue les quantités d'aujourd'hui aux prix passés, plus bas (81 → 98 USD), donc avec une part de KO plus faible | P3 | Conforme |
| V-28 | `/stress-testing`, `/stress-testing/published` · analyste, admin, trader · 1 440 | « À retenir : …, d'abord par. » (trois fois), « À retenir : Le plus grand écart. » | la phrase entière, sa réponse comprise | le découpage commun coupait avant les deux-points | P1 | Corrigé (`01e0e410` (PR #107) ; test `takeaway.test.ts`) |
| V-29 | `/markets/places/XNYS` · tous · toutes | « NYSE Composite · 503 composants » | l'indice suivi, le S&P 500 (503 composants) | registre : `index_name` « NYSE Composite », `index_symbol` SPX ; seule place dans ce cas sur 41 | P1 | Corrigé (`2ca83b20` (PR #105) ; test `test_place_registry_integration.py`) |
| V-30 | `/profile` · trader · 1 440 | « et 396 autres sessions » | — | sessions réelles ouvertes par les séries de parcours sur le compte de démonstration ; la page permet de les fermer | P2 | Ouvert (données : à fermer depuis le profil la veille, liste de contrôle) |
| V-31 | `/portfolios` · trader · 1 440 | bêta de −0,06 (portefeuille) et −0,22 (KO face au S&P 500) | — | recalculé à la main sur 252 séances communes : −0,216, corrélation −0,17 sur l'année des données | P3 | Conforme |
| V-32 | `/discover/trading-floor` · visiteur · toutes | « feu feu vert » ; « 1,645 × 20 % / √252 × 30 000,00 USD = 621,70 USD » (621,75 à la main) | « feu vert » ; un coefficient qui redonne le résultat | le résultat vient du quantile exact (1,644854) : 621,696 | P1 | Corrigé (`1680e0c2` (PR #107) ; parcours `trading-floor.spec.ts`) |
| V-33 | `/markets/GC`, `/markets/EURUSD` · trader · toutes | « Cours de Or », « Cours de Euro / Dollar américain » | une formulation sans élision à deviner | titre du graphique `Cours de ${nom}` | P2 | Corrigé (`f82d49f6`, `d6e922e8` (PR #107) ; parcours `markets.spec.ts`) |
| V-34 | `/markets/SPX` · trader · toutes | « 7 173,00 USD » pour un indice | des points | l'indice a la devise de sa place | P2 | Ouvert (le format d'un indice touche toutes les listes de cours ; pas fait dans cette mission) |
| V-35 | `/markets/SFBT`, `/admin/statistics` · trader, admin · toutes | « (ADR-010) », « (F-ADM-01) » dans le texte | aucune référence interne | textes de provenance de market-engine, note de la page des statistiques | P2 | Corrigé (`f5c5830f`, `8b18601f` (PR #107) ; tests `StatisticsPage.test.tsx`, `test_price_provenance.py`) |
| V-36 | `/strategies` · trader · 1 440 | « 10000 de capital » | « 10 000 de capital » | résumé de la section repliée | P3 | Corrigé (`9cc7fa48` (PR #107)) |
| V-37 | `/portfolios/:id` (conformité islamique) · trader · toutes | « Hypothèse à valider par l'encadrant » | — | mention exigée par EXT-17 (un chiffre choisi par l'équipe, pas un fait) : règle D0 | P3 | Conforme |
| V-38 | `/admin/simulation-settings` · admin · toutes | « Réel différé : … obligations et TUNINDEX simulés » | obligations calculées sur les courbes officielles, BTA et TUNINDEX simulés | partout ailleurs, les obligations sont « Calculé » | P2 | Corrigé (`9cc7fa48`, `d6e922e8` (PR #107) ; test `SimulationSettingsPage.test.tsx`) |
| V-39 | `/markets/UST-2031` · trader · toutes | prix « Calculé », provenance « Source réelle, délai non publié » | — | non corrigé : la ligne de provenance parle du fil de la courbe, pas du prix | P3 | Ouvert |
| V-40 | `/notifications` · trader · toutes | « 1 GC achetés » | « 1 GC acheté » | texte de core-api | P3 | Corrigé (`63cbe048` (PR #108) ; test `NotificationTextsTest`) |
| V-41 | `/profile` · trader · toutes | « Salle de jeu » | « Salle des jeux » | tuile du profil | P3 | Corrigé (`9cc7fa48` (PR #107)) |
| V-42 | tableau de bord, profil, utilisateurs, aperçu par rôle | « Trader », « Apprenant », « client » pour un même rôle | — | « Apprenant » est le libellé du rôle TRADER (ADR-106), « client » le type de compte : deux notions | P3 | Ouvert (vocabulaire à expliquer à l'oral) |
| V-43 | `/dashboard` · trader · 1 440 | « Rejoindre le concours » alors qu'il y est inscrit | « Voir mon concours » | le bouton mène à son concours | P2 | Corrigé (`b6a84ad3` (PR #107) ; test `RoleDashboards.test.tsx`) |
| V-44 | `/` (« À venir ») · visiteur · toutes | le PIB et l'inflation PCE américains du 25/11, publiés à 13:30 UTC, encore « à venir » à 20:29 | seulement ce qui n'est pas encore publié | calendrier public du jour (`startsAt` passé) | P2 | Corrigé (`0b9d36a1` (PR #107) ; test `HomeMarketBands.test.tsx`) |
| V-45 | `/markets` · visiteur · 1 440 | colonne « Classe d'actifs » qui montre « Consommation de base » | un en-tête qui dit ce qu'il montre | la cellule montre le secteur d'une action, la classe sinon | P2 | Corrigé (`8f66846c` (PR #107) ; test `PublicMarketsPage.test.tsx`) |
| V-46 | fiches (graphique) · trader · toutes | « Yahoo Finance et Banque centrale de Tunisie (mode Réel différé) » sous Apple ; « récupéré le 04/11/2026 » sous un graphique qui va au 25/11 | la source de cet instrument | la ligne cite les sources du mode et la date du téléchargement de l'historique, pas les bougies récentes | P2 | Ouvert (provenance par instrument : travail de fond, hors de cette mission) |
| V-47 | `/stress-testing` · admin · 1 440 | « Banques conventionnel/les » coupé en très gros ; « Résilience 15 / 100 » puis « Résiste » | — | le verdict est cohérent (au-dessus des seuils, marge +0,7 pt) ; la coupure est une césure de grand titre | P3 | Ouvert (césure) · Conforme (verdict) |
| V-48 | toutes les pages | « À quoi sert cette page : … » | — | ligne d'objectif exigée par EXT-62 (règle D0) | P3 | Conforme |

## Constats automatiques relus et jugés conformes

| Constat de l'analyse | Pages | Pourquoi c'est conforme |
|---|---|---|
| Variations de −10,03 % (Samsung, 005930) et −5,79 % (ASML) dans « Pouls du marché » | tableau de bord du trader | série réelle de Yahoo Finance : 189 500 → 170 500 KRW et 1 201,20 → 1 131,60 EUR (bougies `REAL` du 24 et du 25/11) |
| Mots anglais « Bureau of Economic Analysis », « Personal Income and Outlays… », titres de presse anglais, « HSBC Holdings plc », « GICS : Consumer Staples » | calendrier économique, actualités, fiche, données de marché | noms propres et titres cités dans leur langue, avec leur source (règle d'or 6) |
| « exchange_calendars », « Natural Earth », « world-atlas » | places, sources, planète | noms des sources citées avec leur licence |
| « core-api », « market-engine », « ai-service », « risk-lab » | « À propos » (schéma d'architecture), supervision | le schéma montre les services ; la supervision est un outil d'exploitation de l'administrateur |
| Requêtes SQL lentes affichées | supervision (administrateur) | outil d'exploitation, réservé à l'administrateur |
| Codes et chemins (« /markets, /trade… », « Place de cotation (exchange) ») | éditeur de leçon (formateur) | l'auteur d'une leçon saisit ces codes : ce sont des valeurs de formulaire, expliquées à côté |
| Identifiants dans le journal d'audit | journal d'audit | sa raison d'être : chaque ligne nomme sa cible |
| axe `color-contrast` sur les mots du titre de l'accueil | accueil, 1 440 et 390 | mots en cours d'apparition au défilement (opacité 0 avant leur tour) ; sans animation, contraste conforme |
| `net::ERR_ABORTED` sur `/quotes` | Marchés | requêtes annulées par la navigation suivante de la visite |
| « Prix de départ : 91,18 USD au 27/10/2026 » | fiche KO | prix de construction du catalogue, daté et sourcé |
| « Ouverts maintenant » 1 056 (V-06) | Marchés | non reproduit ; voir V-06 et ADR-108 D4 |
| 504 en série (fiches, places, signaux de l'IA, suivi de la classe) | analyste, formateur, administrateur | charge de la machine par un autre projet (simulateur iOS, émulateur Android, charge jusqu'à 357) : symptôme d'AUD-21, traité en partie C ; leurs effets d'affichage sont V-16 à V-18 |

# Rapport — Mission EXT-226 à EXT-229 : Marchés, Trader, Portefeuilles et Historique en terminal

- **Demande :** [`docs/demandes/2026-11-21-pages-trading.md`](../demandes/2026-11-21-pages-trading.md). La maquette de référence (celle d'EXT-212) n'est pas versionnée : autre nom de marque, chiffres d'exemple.
- **Décisions :** [ADR-101](../decisions/ADR-101-pages-de-trading.md) (D1 à D12). Formules ajoutées : F-ANA-12 (chiffres d'une période de bougies), F-PRF-04 (poids d'une position), dans [`docs/formules.md`](../formules.md).
- **Quatre missions, quatre PR, fusionnées une par une, chacune partie de `main` à jour :**

| Page | Branche | PR | Commit vérifié | Fusion |
|---|---|---|---|---|
| Marchés (EXT-226) | `feat/ext226-marches` | #75 | `db7751a4` | `cdc6f677` |
| Trader (EXT-227) | `feat/ext227-trader` | #76 | `e9de2b02` | `f134f7ac` |
| Portefeuilles (EXT-228) | `feat/ext228-portefeuilles` | #77 | `34cd184e` | `f7c3faf6` |
| Historique (EXT-229) | `feat/ext229-historique` | #78 | `ad48d722` | voir le journal |

- **Sous-agents :** trois, des critiques de design qui ne voient que les captures et la grille de `docs/02` §11 (Marchés, Trader, Portefeuilles). L'Historique est relu sans sous-agent.
- **Traçabilité :** EXT-226 à EXT-229 dans [`docs/matrice-tracabilite.md`](../matrice-tracabilite.md) ; journal du 21/11/2026.

## 1. Ce qui a changé

**Commun aux quatre pages.** Un en-tête d'espace de travail partagé (`WorkspaceHeader` : fil d'Ariane, grande icône, titre, nature des données, actions), sans image d'archive : exception voulue à EXT-108 (ADR-101 D1). Le terminal de risque l'utilise aussi, rendu à l'identique. Les cases de chiffres (`KpiCard`) reçoivent une pastille d'icône, une ligne de contexte et une bulle ⓘ à côté du libellé. Le bandeau réglementaire et la mention « Exécution simulée » restent visibles ; tokens de l'ADR-096 inchangés.

**Marchés (`/markets`).**
- Quatre chiffres : instruments (dont indices), actions (et secteurs), places en séance (et la prochaine), valeurs réelles. Ils sont lus dans les totaux du serveur, une page d'une ligne.
- Le catalogue (8/12) défile dans son propre cadre, avec ses onglets Instruments / Actualités / Économie, la recherche, les classes d'actifs et les filtres avancés. Ses colonnes suivent sa largeur, pas celle de l'écran.
- La veille des marchés (4/12) : les 5 plus fortes hausses et baisses triées par le serveur, et la liste de suivi.
- Sous la ligne de flottaison : l'évolution d'un cours, avec ses chiffres de période (F-ANA-12), puis les dernières actualités et l'agenda.
- Les logos de la liste suivent le rythme du quota de l'adresse IP : **426 réponses 429 → 0**.

**Trader (`/trade`).**
- « Terminal de trading » : l'en-tête dit l'exécution simulée, le portefeuille actif et l'état de la place.
- Une bande de la liste de suivi.
- Le ticket (5/12, collant) à côté de l'analyse du marché (7/12, graphique et carnet) dès 1 280 px ; avant, l'un sous l'autre. Le ticket n'est pas réécrit : il contenait déjà tout ce que liste la demande.
- Les ordres du portefeuille : une colonne par donnée, une pastille achat / vente, et un filtre tous / en cours / exécutés / arrêtés, chacun avec son nombre d'ordres.

**Portefeuilles (`/portfolios`).**
- La synthèse : une carte par portefeuille, chacun dans sa devise, jamais additionnés. « Afficher » le choisit, la carte choisie dit « Affiché » ; un sélecteur dans l'en-tête fait de même.
- Le portefeuille affiché a quatre chiffres : valeur totale, performance, valeur investie et capital de départ, liquidités et leur part.
- La performance (8/12) ; à côté (4/12), la répartition en anneau (total au centre, montant et part dans la légende), l'exposition par devise et les transactions récentes.
- Les positions, avec leur poids (F-PRF-04) et un filtre par classe d'actifs ; le risque sur toute la largeur.

**Historique (`/transactions`).**
- Quatre chiffres comptés par le serveur avec les filtres de la page : transactions, achats, ventes, dernière exécution. Chaque case dit « Avec vos filtres » ou « Toute la période ».
- « Exporter en CSV » (avec les filtres) et « Dictionnaire des colonnes » sont dans l'en-tête ; le dictionnaire s'ouvre dans un panneau latéral.
- Les filtres tiennent sur une ligne dès 1 536 px. Le registre affiche le sens en pastille, et le type d'ordre sur une ligne.

## 2. Des zones de la demande aux composants

| Zone demandée | Composant | Données |
|---|---|---|
| En-tête des quatre pages | `shared/ui/WorkspaceHeader`, `Breadcrumb` | — |
| Marchés — vue d'ensemble | `MarketsOverview`, `RealShareKpi`, `markets-overview.ts` | `/market/instruments/page?size=1` (totaux), `/market/markets` |
| Marchés — exploration 8/12 | `Tabs` + `MarketsCatalogue`, `CatalogueFilterBar`, `InstrumentList` (cadre, requêtes de conteneur, `logo-pacer.ts`) | pages du catalogue |
| Marchés — veille 4/12 | `MarketIntelligence`, `QuoteRowList`, `useDayMovers` | tri `DAY_CHANGE` + `dayMove`, liste de suivi, cotations en direct |
| Marchés — analyse 7/12 et 5/12 | `MarketFocusPanel` (chargé à la demande), `MarketFocusChart`, `LatestHeadlines`, `EconomicCalendarCard` compact | bougies, actualités, calendrier |
| Trader — bande | `WatchlistStrip` | liste de suivi, cotations |
| Trader — terminal | `OrderTicket` (existant), `TradeChartPanel` → `InstrumentChartCard`, `OrderBookCard` | — |
| Trader — ordres | `OrdersPanel`, `OrdersTable`, `SidePill`, `order-groups.ts` | `/orders` |
| Portefeuilles — synthèse | `PortfolioCard` (existant, option de sélection) | `/portfolios` |
| Portefeuilles — chiffres, répartition | `PortfolioKpis`, `AllocationDonutCard` → `DonutChart`, `AllocationBars`, `allocation-donut.ts` | `/portfolios/{id}/allocation` |
| Portefeuilles — performance, positions, transactions, risque | `PerformanceCard`, `PositionsCard` (poids, filtre), `RecentTransactionsWidget`, `RiskCard` (existants) | — |
| Historique — chiffres | `HistoryKpis`, `useHistoryKpis` | `/executions?size=1` avec les filtres |
| Historique — filtres, registre | `HistoryFiltersBar`, `HistoryTable`, `Pagination` | `/executions` |
| Historique — dictionnaire | `ColumnDictionaryPanel`, `parseCsv` | `/executions/export/dictionary` |

## 3. Demandé mais sans donnée

Rien n'a été inventé, aucune API n'a été modifiée. Ces blocs ne sont pas affichés, ou le sont autrement :

| Page | Demandé | Pourquoi | Ce qui est montré |
|---|---|---|---|
| Marchés | Instruments les plus actifs | Le volume n'existe que dans les bougies d'un instrument ; le catalogue ne le connaît pas et le serveur ne trie pas sur lui | Hausses, baisses, liste de suivi |
| Marchés, Trader | Mini-graphiques de tendance dans la veille et la bande | La donnée existe, mais il faut un appel par instrument (15 lignes), au-delà du budget de 15 requêtes au premier affichage | Le graphique « Évolution du cours » ; celui de la fiche au Trader |
| Marchés | KPI « Économie », « Volume » | Pas d'agrégat | Calendrier et indicateurs dans l'onglet Économie |
| Historique | Volume total exécuté | Chaque transaction est dans la devise de son instrument : les additionner mélangerait des devises ; l'API ne donne pas de total (l'export CSV en écrit un par devise de portefeuille) | Nombre de transactions, achats, ventes, dernière exécution |
| Historique | Filtre « Statut » | L'historique ne contient que des exécutions ; les statuts des ordres sont au Trader | — |
| Historique | Synthèse : volume par période, répartition par portefeuille, frais cumulés | Aucun agrégat dans l'API ; les frais sont en plusieurs devises | La répartition achats / ventes, dans les chiffres |

Le reste existait déjà dans les données, sous un autre nom :
- les types d'ordres et les validités sont ceux du moteur ;
- le statut de cotation, l'origine et le délai sont dans les cellules de la place et du cours ;
- le volume est sous le graphique du Trader ;
- la fourchette est dans le carnet.

## 4. Avant / après (plateforme réelle, 21/11/2026)

### Lighthouse, sur téléphone (médiane de trois passages ; accessibilité ; CLS)

| Page | Avant | Après |
|---|---|---|
| `/markets` | 87 (85 avec la première version) | **95**, accessibilité 100, CLS 0 |
| `/trade` | 98 | **97**, accessibilité 100, CLS 0 |
| `/portfolios` | 99 | **96**, accessibilité 100, CLS 0 |
| `/transactions` | 99 | **99**, accessibilité 100, CLS 0 |

Les « avant » de `/trade`, `/portfolios` et `/transactions` sont mesurés avec l'image d'avant la mission (`retour-ext226`), remise en ligne le temps de la mesure. Trader et Portefeuilles perdent 1 à 3 points : ils lisent plus de données au premier affichage, mais restent au-dessus de 90. Pour `/markets`, la première version était à 85 : le catalogue entier (380 Ko de JSON) et la bibliothèque de graphiques (174 Ko) étaient lus au premier affichage. Lire les comptes dans les totaux du serveur et charger le graphique à la demande l'a mise à 95 (ADR-101 D8). L'accueil et les pages publiques ne sont pas touchés : la comparaison au pixel près passe à chaque suite d'interface.

### Requêtes (trader, `task requests:measure`)

| Page | Premier affichage avant → après | Page entière avant → après | Réponses 429 avant → après |
|---|---|---|---|
| `/markets` | 6 → 10 (analyste : 11) | 18 → 14 (analyste : 16) | **426 → 0** |
| `/trade` | 7 → 7 | 7 → 7 | 0 → 0 |
| `/portfolios` | 9 → 10 | 9 → 16 | 0 → 0 |
| `/transactions` | 6 → 8 | 6 → 8 | 0 → 0 |

Le budget de 15 requêtes au premier affichage est tenu partout. Ce qui est sous la ligne de flottaison est lu à l'approche (ADR-094).

### Mots visibles à 1 440 px (page parcourue jusqu'en bas ; `docs/captures/design/pages-trading-captures.mjs`)

| Page | Mots avant → après | Prose avant → après |
|---|---|---|
| `/markets` | 341 → 614 | 234 → 418 |
| `/trade` (sans instrument) | 185 → 204 | 169 → 186 |
| `/trade?symbol=KO` | — → 595 | — → 421 |
| `/portfolios` | 109 → 796 | 69 → 556 |
| `/transactions` | 268 → 295 | 104 → 125 |

**Lecture honnête : la prose augmente.** L'objectif était « moins de prose, autant de données ». Il n'est pas atteint, et les pages montrent désormais bien plus de données.
- **Marchés.** Mesurée hors des blocs de données (titres d'actualité, intitulés de publications, noms d'instruments), la prose explicative passe de **45 à 181 mots**. Elle vient des titres de cartes, des contextes des chiffres et surtout des sources sous le graphique (environ 60 mots de licence). Piste : ces sources derrière ⓘ. C'est un composant commun : autre PR.
- **Portefeuilles.** La page montre désormais tout le portefeuille affiché, avec des cartes existantes (performance, positions, risque) qui portent leurs descriptions et phrases « À retenir ». Piste : ces descriptions derrière ⓘ (`QuietCardsContext`), comme au tableau de bord.
- **Explications déplacées derrière ⓘ :** l'explication des ordres et la phrase « À retenir » du Trader, la part réelle de Marchés (devenue un chiffre) et les descriptions de la rangée d'analyse.

### Captures

Elles sont prises à 1 440, 1 024, 768 et 390 px, au format WebP :
- avant : `docs/rapport/captures/pages-trading/avant/` ;
- après : `docs/rapport/captures/pages-trading/apres/`, avec `mesures-*.json`.

Aucune capture ne montre d'erreur de console ni de débordement à 390 px.

## 5. Critique de design, et ce qui a été corrigé

Trois sous-agents ont relu les captures avec la grille de `docs/02` §11, sans voir le code. Leurs remarques sur l'accent bleu et les titres sans empattement sont écartées : elles viennent d'une version ancienne de `docs/02`, et la demande impose les tokens de l'ADR-096.

- **Marchés :**
  - un en-tête « Devise » sans colonne. C'était un bogue : le remplacement d'une classe n'avait pas pris, parce que Prettier avait coupé la ligne ;
  - classes d'actifs coupées dans une rangée défilante : elles passent à la ligne ;
  - cours de la veille sans devise, alors que la liste mêle USD, INR, HKD et JPY : la devise est ajoutée ;
  - indice classé parmi les actions : il porte « Non négociable » ;
  - séparateur de milliers invisible : corrigé ;
  - légende qui disait « bougie » sous un graphique en ligne : corrigée ;
  - bulle des valeurs réelles mal placée : elle est à côté du libellé.
- **Trader :**
  - analyse écrasée à 1 024 px : les deux colonnes ne commencent qu'à 1 280 px ;
  - ticket éloigné de l'action : il est collant, et son bouton reste à l'écran ;
  - état vide sans action : « Parcourir les marchés » est ajouté ;
  - bande de suivi vide trop haute : elle est compacte ;
  - « Au marché » coupé sur deux lignes : corrigé.
- **Portefeuilles :**
  - cartes étirées vides (« Transactions récentes » d'environ 1 400 px, répartition) : hauteurs naturelles, transactions sous la répartition ;
  - VaR coupée (« 415,07 U ») dans 5 colonnes : le risque passe sur toute la largeur ;
  - total trop large pour l'anneau : l'anneau est agrandi ;
  - deuxième bouton plein sur la carte affichée : il dit « Affiché » ;
  - chiffre « Valeur totale » sans contexte : il dit le nombre de positions ouvertes ;
  - « À retenir » mal aligné : corrigé ;
  - débordement de 43 px à 390 px : les montants des chiffres sont sur une colonne sur téléphone.
- **Écartés, avec leur raison (composants communs à d'autres pages, autre PR) :**
  - Marchés : la barre du haut à 1 024 px (le bouton « Passer un ordre » chevauche l'horloge) ; l'agenda compact (la prochaine publication y apparaît deux fois) ;
  - Trader : le carnet d'ordres (deux bulles ⓘ, licence répétée) ; la barre d'outils du graphique ; le pied collant du ticket sur un téléphone ; le libellé du portefeuille coupé dans la liste ;
  - Portefeuilles : l'en-tête commun à 1 024 px ; l'intérieur des cartes de synthèse.
  - Le verdict des critiques est « à mi-chemin entre un terminal et un tableau de bord SaaS ». Les défauts qu'elles ont relevés pour l'expliquer (cartes étirées, chiffres coupés, colonnes écrasées) sont ceux qui ont été corrigés.

## 6. Ce que la vérification a trouvé, et corrigé

- **Marchés :**
  - Avant la refonte, la page déclenchait 426 réponses 429 sur les logos. Corrigé par le rythme des logos (ADR-101 D3).
  - Après la première version, Lighthouse était à 85. Corrigé : 95 (D8).
  - Série réelle : quatre échecs axe-core `target-size`, parce que l'en-tête « Devise » était trop étroit. La colonne n'apparaît qu'à partir de 52rem (D9).
  - Garde de la règle d'or 19 (test `market-value-labels`) : les listes de la veille montraient un cours sans son origine. Corrigé.
  - Suite d'interface : un libellé de bouton de 4 mots (règle n° 1) et un nom de place coupé par « … ». Corrigés.
  - Corpus de Dali : il doit suivre les ADR et les formules (test d'infrastructure). Il est régénéré, et core-api est reconstruit à chaque page.
- **Trader :**
  - Le nom accessible de la bande cachait le cours visible (axe-core `label-content-name-mismatch`). Corrigé.
  - Série réelle : la notification « Ordre modifié » couvrait « Annuler » sur la dernière ligne. Une marge est réservée sous les ordres.
  - Une série lancée juste après le redémarrage de core-api a échoué sur la mesure de latence : 95e centile de `/portfolios/{id}/risk` à 340 ms, JVM froide, machine en swap. La série a été relancée après une chauffe, verte.
- **Portefeuilles :** le nom du portefeuille affiché était un lien en double avec sa carte, ce qui cassait un test unitaire. Il n'est un lien que pour un portefeuille seul.
- **Historique :**
  - Série réelle : le titre « Registre des transactions » rendait ambiguë la région « Transactions » que lit le parcours (mode strict de Playwright). La carte s'appelle maintenant « Registre des exécutions ».
  - Trois échecs venaient du réseau du poste et non du projet : `ERR_NETWORK_CHANGED` pendant l'audit du site, puis `ENOTFOUND` sur trois sites officiels différents (`cashmarket.deutsche-boerse.com`, `www.ins.tn`, `www.cboe.com`), alors que les trois se résolvent bien. Le DNS du routeur (192.168.100.1) laissait tomber des requêtes. Les fichiers touchés ont été rejoués, verts.

## 7. Vérification (ADR-032 : minutes de CI épuisées, vérification locale)

| Page | Lint, types, Vitest | Interface | Infra, Dali | Images (retour) | Série réelle |
|---|---|---|---|---|---|
| Marchés | ✅, 496 ciblés puis complet | 461 + 318 ciblés | 54, 108 | web `ef51449dec74`, core-api `f964ed32eac2` (`retour-ext226`) | **304 réussis, 0 échec** |
| Trader | ✅, 1 806 | 462 + 317 | 54, 119 | web `ada6a95a9fb9`, core-api `7a90d5b914b2` (`retour-ext227`) | **304 réussis, 0 échec** |
| Portefeuilles | ✅, 1 810 | 464 + 317 | 54, 119 | web `fdbc5bcedd48`, core-api `22a188b75f73` (`retour-ext228`) | **304 réussis, 0 échec** |
| Historique | ✅, 1 812 | 464 | 54, 119 | web `2224b921303a`, core-api reconstruit avec le corpus (`retour-ext229`) | **295 réussis** ; 1 échec externe (DNS, `cboe.com`) puis le fichier rejoué : 3 réussis ; les 8 mesures du budget de requêtes, qui ne tournent qu'après un passage sans échec, lancées seules : 8 réussis |

La CI est à rejouer sur les PR #75 à #78 dès le retour des minutes (ADR-032).

## 8. Tests existants modifiés, et pourquoi

Aucun test supprimé, affaibli ou sauté. Tests ajoutés : `markets-overview`, `logo-pacer`, `focus-choices`, `chart-data` (F-ANA-12), `order-groups`, `allocation-donut`, `position-weight`, `csv` (lecture).

| Test | Modification | Raison |
|---|---|---|
| `MarketsPage.test.tsx` — « dit en haut la part de valeurs réelles » | « de valeurs réelles » → « Valeurs réelles » | Libellé visible changé : la ligne est devenue une case chiffrée |
| `MarketsPage.test.tsx` — frappe et tri | Ne compte que les pages du catalogue (100 lignes) | Nouvelles demandes sur le même service : la veille (5 lignes) et les totaux (1 ligne) |
| `MarketsPage.test.tsx` — liste virtuelle | Hauteur de ligne 76 → 68 px ; défilement du cadre au lieu de la fenêtre | Contenu déplacé : la liste défile dans son cadre, en ligne compacte |
| `MarketsPage.test.tsx` — erreur | Alerte lue dans la région « Instruments » | Service arrêté : la veille dit aussi son erreur |
| `e2e/markets.spec.ts` — catalogue | Défile le cadre de la liste jusqu'à sa fin | Contenu déplacé : la liste défile dans son cadre |
| `src/test/fake-market.ts` | Liste de suivi vide par défaut | Nouvelle demande de la veille (infrastructure des tests) |
| `TransactionsPage.test.tsx` — aide `showHistory` | Les pages d'une ligne (chiffres) ont leur propre réponse | Nouvelles demandes sur le même service : les suites de réponses du test restent au tableau |
| `TransactionsPage.test.tsx` — export | Le dictionnaire s'ouvre dans un panneau, le fichier se télécharge depuis lui | Contenu déplacé dans un panneau latéral (demande) |

## 9. Limites restantes

- **Prose plus longue** sur Marchés et Portefeuilles (§ 4) : les deux pistes y sont décrites.
- **Composants communs non touchés** : barre du haut à 1 024 px, agenda compact, carnet d'ordres, barre d'outils du graphique, pied collant du ticket sur téléphone, en-tête commun à 1 024 px.
- **Écarts de proportions avec la demande :**
  - Portefeuilles : le risque est sur toute la largeur et les transactions sont sous la répartition, au lieu de 7/5 côte à côte : la VaR était coupée ;
  - Historique : les filtres tiennent sur une ligne dès 1 536 px seulement, pour ne couper aucun choix ;
  - Marchés et Trader : pas de mini-graphiques (budget de requêtes).
- **Machine sous pression mémoire** (swap à 7,5 Go sur 8) pendant les séries : séries plus longues, et une mesure de latence ratée après un redémarrage, refaite après chauffe.

## 10. Questions probables du jury

**Pourquoi la page Marchés faisait-elle des erreurs 429, et comment les avez-vous supprimées sans toucher au gateway ?**
Les logos sont des images servies sans jeton : le gateway les compte dans le quota de l'adresse IP (20 par seconde, rafale de 80). Faire défiler 1 000 lignes en demandait des centaines d'un coup. Un seau de jetons dans le navigateur laisse partir 10 logos, puis 8 par seconde. Une ligne sortie de l'écran avant son tour abandonne sa place. Le quota est une protection : on s'y adapte, on ne le relève pas.

**Pourquoi la liste des instruments défile-t-elle dans un cadre ?**
Elle grandissait avec la page à mesure qu'on la parcourait (1 105 instruments, 16 000 px) : rien ne pouvait se placer dessous. Dans son cadre, le graphique et les actualités restent à portée. Les colonnes suivent la largeur du cadre (requêtes de conteneur), pas celle de l'écran.

**Comment savez-vous que les « plus fortes hausses » sont vraies ?**
Le serveur trie tout le catalogue sur la variation depuis la clôture de la veille, et filtre les instruments en hausse : une liste de hausses ne peut pas montrer une baisse. L'appel existant `/quotes/movers` mêlait les deux en valeur absolue : il n'a pas été retenu.

**Pourquoi ne pas afficher le volume total exécuté dans l'historique ?**
Une transaction sur Airbus est en euros, une sur Coca-Cola en dollars, une sur la SFBT en dinars. Les additionner donnerait un nombre sans unité. L'API ne fournit pas de total. L'export CSV, lui, écrit un total par devise de portefeuille.

**Les parts de l'anneau des portefeuilles font-elles bien 100 % ?**
Ce sont les parts calculées par le serveur, liquidités comprises. Un test vérifie, sur un exemple calculé à la main, que la somme des montants redonne la valeur totale écrite au centre. La couleur suit la classe d'actifs, jamais son rang.

**Pourquoi avez-vous laissé l'Historique avec des filtres sur deux lignes à 1 440 px, alors que la demande voulait une ligne ?**
Sur une ligne à 1 440 px, les choix étaient coupés (« Tous mes port… »). Une donnée coupée est pire qu'une deuxième ligne. Dès 1 536 px, tout tient sur une ligne.

**Qu'est-ce qui prouve que rien n'a été cassé ?**
Pour chaque page, on a relancé :
- les tests unitaires complets ;
- la suite d'interface, avec la comparaison au pixel près des pages publiques ;
- la série réelle complète (304 parcours sur la vraie plateforme) sur le commit fusionné.

Les images en ligne gardent leur étiquette de retour (`retour-ext22x`) : une page peut revenir en arrière en une commande.

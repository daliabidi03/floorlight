# Rapport — Mission EXT-230 et EXT-231 : fiche instrument en « terminal hybride », finitions des pages de trading

- **Demande :** [`docs/demandes/2026-11-21-fiche-instrument-et-finitions.md`](../demandes/2026-11-21-fiche-instrument-et-finitions.md).
- **Décisions :** [ADR-102](../decisions/ADR-102-fiche-instrument-et-finitions.md) : D1 à D6 pour la fiche, D7 à D13 pour les finitions, avec les deux inventaires « avant → après ».
- **Deux missions, deux PR, fusionnées l'une après l'autre :**

| Mission | Branche | PR | Commit vérifié | Fusion |
|---|---|---|---|---|
| Fiche instrument (EXT-230) | `feat/ext230-fiche-instrument` | #79 | `abdb3676`, puis `6a8ebf3e` (test corrigé) | `ec47d34d` |
| Finitions (EXT-231) | `feat/ext231-finitions-trading` | #80 | `b187bed1` | voir le journal |

- **Sous-agents :** aucun. Les trois sous-agents de la session ont servi à la mission précédente (EXT-226 à EXT-229) ; la critique de design est donc faite sans sous-agent, sur les captures, avec la grille de `docs/02` §11 (§ 6).
- **Traçabilité :** EXT-230 et EXT-231 dans [`docs/matrice-tracabilite.md`](../matrice-tracabilite.md) ; journal du 21/11/2026 (soir).

## 1. Ce qui a changé

### La fiche instrument (`/markets/:symbol`, EXT-230)

- **Barre collée** au-dessus des huit onglets, à toutes les largeurs : logo, symbole, nom, dernier cours, variation, origine du cours, « Suivre » et « Trader {symbole} ». Les deux boutons ont **quitté** l'en-tête, ils n'y sont pas copiés : deux liens « Trader KO » dans la même page seraient ambigus pour un lecteur d'écran (ADR-102 D2).
- **Aperçu « hybride »** :
  - colonne principale (8/12) : le graphique existant, les chiffres de la séance (ouverture, plus haut, plus bas, clôture précédente, volume), puis les caractéristiques ;
  - colonne secondaire (4/12) : l'instantané du cours, les alertes de prix, les horaires ; leurs phrases d'explication sont derrière ⓘ ;
  - plus bas, lus à l'approche : quatre aperçus (Technique, Fondamentaux, Prédiction IA, Actualités et sentiment), chacun avec deux ou trois chiffres et « Voir l'onglet », puis la bande « Données et provenance ».
- **Les sept autres onglets** gardent tout leur contenu. Les aperçus appellent les mêmes crochets que leurs onglets : passer à l'onglet ne redemande rien (ADR-102 D4).
- **L'aperçu de la prédiction** donne la variation prévue, l'intervalle à 80 %, le prix attendu, et dit en toutes lettres si le modèle fait mieux ou non que la référence naïve. Il se termine par « Aide à la décision, pas un conseil en investissement. » Le risque et la performance attendue restent deux notes distinctes, dans leur onglet.
- **La fiche publique** (`/markets/:symbol` sans connexion) n'est pas touchée.

### Les finitions (EXT-231)

**Marchés (`/markets`).**
- Une rangée de **huit chiffres** remplace les quatre cartes : instruments (et secteurs), actions, obligations, matières premières, devises, indices (« Suivis, non négociables »), valeurs réelles, places en séance. Tous sont les comptes du serveur, joints à la page de totaux du catalogue (ADR-102 D7).
- Les descriptions des cartes passent derrière ⓘ. La licence sous le graphique passe derrière une bulle « Licence : {source} » ; le nom de la source et sa date restent visibles.
- L'agenda compact ne montre plus deux fois le prochain événement.
- La grille reste à 8/4 (§ 3).

**Trader (`/trade`).**
- L'en-tête montre l'instrument choisi : symbole, cours, variation, état de la place, origine du cours.
- Le tableau des ordres gagne « Validité », « seuil franchi » et « modifié le … » (ADR-102 D11).
- Le carnet d'ordres n'a plus qu'une bulle ⓘ au lieu de deux (comme l'alerte de prix de la fiche et l'agenda compact), et sa licence n'est plus répétée.
- Sur téléphone, le pied du ticket (coût, total, bouton) n'est plus collé en bas de l'écran : il cachait les champs de protection pendant la saisie (ADR-102 D9).

**Portefeuilles (`/portfolios`).**
- Performance à 7 colonnes, répartition et transactions récentes à 5 ; le risque reste sur toute la largeur (ADR-102 D12).
- Descriptions des cartes et phrases « À retenir » derrière ⓘ.
- Le sélecteur « Portefeuille affiché » prend la largeur du nom le plus long, qui se coupait.

**Historique (`/transactions`).**
- Chaque ligne a un bouton « Ouvrir » : un panneau latéral montre tous les champs que le serveur renvoie pour l'exécution, identifiants compris.
- Un sélecteur « Colonnes » masque ou réaffiche les colonnes. Toutes sont visibles au départ ; la date et l'instrument restent toujours.

**Composants communs.**
- Barre du haut : le champ de recherche ne chevauche plus l'horloge à 1 024 px.
- En-tête commun : les actions passent sous le titre jusqu'à 1 279 px ; à 1 024 px, le titre se coupait sur trois lignes.

## 2. Inventaire : rien n'a disparu

L'inventaire complet est dans l'ADR-102 :
- **fiche instrument** : D1, 27 éléments de l'ancienne fiche, chacun avec son nouvel emplacement et sa condition d'affichage (rôle, type d'instrument) ;
- **finitions** : tableau « Inventaire d'EXT-231 », 9 déplacements.

Résumé de ce qui a bougé (tout le reste est resté à sa place) :

| Élément | Ancien emplacement | Nouvel emplacement |
|---|---|---|
| « Suivre », « Trader {symbole} » | en-tête de la fiche | barre collée au-dessus des onglets |
| Ouverture, plus haut, plus bas, clôture précédente, volume | carte Cotation de l'Aperçu | rangée « Chiffres de la séance » sous le graphique |
| Graphique | onglet Graphique | onglet Graphique **et** Aperçu |
| Trois chiffres de chaque onglet Technique, Fondamentaux, Prédiction IA, sentiment | seulement dans l'onglet | aussi dans un aperçu de l'Aperçu |
| Descriptions des cartes (Marchés, Portefeuilles, colonne secondaire de la fiche) | sous le titre | derrière ⓘ du titre |
| « À retenir » de Portefeuilles | sous la carte | derrière ⓘ « À retenir » |
| Licence des sources de graphique | phrase visible | bulle « Licence : {source} » |
| Deux ⓘ du carnet d'ordres | deux bulles | une bulle |
| Quatre indicateurs de Marchés | quatre cartes | rangée de huit chiffres |
| Validité, seuil franchi, dernier changement d'un ordre | absents de l'écran | tableau des ordres |
| Tous les champs d'une exécution | absents de l'écran | panneau « Détail de l'exécution » |

Vérifié par les tests unitaires de la fiche, et par le parcours réel `markets.spec.ts`, qui ouvre les huit onglets de KO (cotation réelle différée) et de SIAME (simulé).

## 3. Des zones de la demande aux composants

| Zone demandée | Composant | Données |
|---|---|---|
| En-tête de la fiche | `InstrumentPage` (en-tête existant) | `/market/instruments/{symbol}`, cotation en direct |
| En-tête collé, actions | `InstrumentStickyBar`, `InstrumentBarQuote`, `WatchButton` ; `Tabs isAsideAlwaysShown` | cotation, liste de suivi |
| Aperçu — graphique | `InstrumentOverview` → `InstrumentChartCard` (existant) | bougies |
| Aperçu — statistiques du jour | `DayStatsRow`, `day-figures.ts` | cotation en direct |
| Aperçu — colonne secondaire | `InstrumentQuoteCard`, `PriceAlertCard`, `TradingHoursCard` (existants) | cotation, alertes, horaires |
| Aperçu — informations clés | `InstrumentTermsCard` (existant) | fiche |
| Aperçu — quatre aperçus | `OverviewPreviews`, `OverviewPreviewCard`, `overview-previews.ts` | indicateurs, fondamentaux, prédiction, sentiment (mêmes crochets que les onglets) |
| Aperçu — provenance | `ProvenanceBand` | historique et provenance |
| Marchés — chiffres par classe | `MarketsOverview`, `OverviewFigure`, `RealShareKpi`, `markets-overview.ts` (`countsByClass`) | totaux du catalogue, places |
| Licence derrière ⓘ | `SourcesLine isCompact` | sources du graphique |
| Agenda compact | `EconomicCalendarCard`, `NextTimedPublication`, `calendar.ts` (`nextTimedPublicationOf`) | calendrier |
| Carnet d'ordres | `OrderBookCard`, `Card hasSingleBubble` | carnet simulé |
| Ticket sur téléphone | `OrderTicket` | — |
| Trader — en-tête | `TradePage` + `InstrumentBarQuote` | cotation de l'instrument choisi |
| Trader — ordres | `OrdersTable` | `/orders` |
| Portefeuilles — 7/5 | `PortfoliosPage` | — |
| Historique — détail | `HistoryTable` (« Ouvrir »), `ExecutionDetailPanel` | `/executions` |
| Historique — colonnes | `ColumnPicker` (existant), `history-columns.ts` | — |
| Barre du haut, en-tête commun | `TopBar`, `PageHeader hasActionsBesideFromXl`, `WorkspaceHeader` | — |

## 4. Demandé mais sans donnée

Rien n'a été inventé et aucune API n'a été modifiée. Ces éléments ne sont pas affichés, ou le sont autrement :

| Page | Demandé | Pourquoi | Ce qui est montré |
|---|---|---|---|
| Trader | Frais dans le tableau des ordres | `OrderResponse` n'a pas de champ de frais : les frais existent par exécution | Les frais de chaque exécution dans l'Historique, et les coûts de l'ordre dans son analyse (bouton de la ligne) |
| Historique | Colonne « Statut » | L'Historique liste des exécutions, et une exécution n'a pas de statut dans l'API ; les statuts sont ceux des ordres, au Trader | — |
| Marchés | Exploration à 7/12 | Pas un manque de donnée, mais la condition « si le tableau reste lisible » n'est pas remplie : à 7/12, il perdait la colonne « Devise » (ADR-102 D7) | Exploration à 8/12 |
| Fiche | Ordres liés (OCO) | Le moteur ne les gère pas | Rien n'est ajouté |
| Marchés, Portefeuilles | Prose au niveau d'avant EXT-226 | Objectif non atteint sans retirer de données (§ 5) | Prose réduite, toutes les données gardées |

## 5. Mesures (plateforme réelle, 21/11/2026)

### Lighthouse, sur téléphone (médiane de trois passages, image finale `036cc46db310`)

| Page | Avant | Après | Accessibilité | CLS |
|---|---|---|---|---|
| `/markets/KO` (Aperçu) | 94 (EXT-230) | **92** | 100 | 0 |
| `/markets` | 95 (EXT-226) | **95** | 100 | 0 |
| `/trade` | 97 (EXT-227) | **98** | 100 | 0,020 |
| `/portfolios` | 96 (EXT-228) | **98** | 100 | 0 |
| `/transactions` | 99 (EXT-229) | **98** | 100 | 0 |

- **Seuil de 90 tenu partout ; objectif de 95 atteint sur quatre pages sur cinq.** La fiche est à 92 : 94 à la mesure d'EXT-230, 94 au premier passage d'EXT-231 sur une image presque identique, 92 au dernier. Le premier des trois passages est toujours à 69-79 (cache froid) ; la médiane varie de deux points d'une mesure à l'autre sur cette machine. La fiche lit le graphique au premier affichage : c'est ce qu'elle a de plus lourd.
- **Trader, CLS 0,020** (0 avant) : l'instrument choisi, dans l'en-tête, s'affiche à l'arrivée de sa cotation. C'est cinq fois sous le seuil de 0,1.

### Requêtes (trader, `task requests:measure`)

| Page | Premier affichage | Page entière | Réponses 429 |
|---|---|---|---|
| `/markets/KO` (Aperçu), EXT-230 | **8** | **12** | 0 |
| `/markets/SIAME` (Aperçu, simulé), EXT-230 | **8** | **12** | 0 |
| `/markets/KO?onglet=…` (sept onglets ouverts directement), EXT-230 | **6 à 8** | 6 à 8 | 0 |
| `/markets/KO` après EXT-231 | **8** | **12** | 0 |
| `/markets` : EXT-226 → EXT-231 | 10 à 11 → **11** | 14 à 15 → **15** | 0 |
| `/trade` : EXT-227 → EXT-231 | 7 → **7** | 7 → **7** | 0 |
| `/trade?symbol=KO` après EXT-231 | **12** | **12** | 0 |
| `/portfolios` : EXT-228 → EXT-231 | 10 → **10** | 16 → **16** | 0 |
| `/transactions` : EXT-229 → EXT-231 | 8 → **8** | 8 → **8** | 0 |

- L'ancienne fiche n'avait pas été mesurée seule avant EXT-230 : il n'y a pas de chiffre « avant » pour elle.
- **Fiche :** l'Aperçu lit les bougies du graphique dès le premier affichage. Les quatre aperçus lisent leurs données à l'approche (d'où 12 pour la page entière). Les autres onglets ne lisent rien tant qu'ils ne sont pas ouverts.
- **Marchés :** les chiffres par classe d'actifs sont lus dans la même page de totaux qu'avant : aucune requête de plus. L'écart de 10 à 11 vient des logos, servis sans jeton : leur nombre dépend de ce qui est à l'écran à cet instant.
- **Le budget de 15 au premier affichage est tenu partout, sans aucune 429.**

### Mots visibles à 1 440 px (page parcourue jusqu'en bas)

| Page | Avant EXT-226 (ou EXT-230 pour la fiche) | Après EXT-226 à EXT-230 | **Après EXT-231** |
|---|---|---|---|
| `/markets/KO` Aperçu | 330 mots, prose 251 | 526, prose 387 | **487, prose 349** |
| `/markets/KO` Graphique | 161, prose 131 | 166, prose 132 | **127, prose 94** |
| `/markets` | 341, prose 234 | 614, prose 418 | **598, prose 397** |
| `/trade` (sans instrument) | 185, prose 169 | 204, prose 186 | **206, prose 188** |
| `/trade?symbol=KO` | — | 595, prose 421 | **536, prose 360** |
| `/portfolios` | 109, prose 69 | 796, prose 556 | **731, prose 508** |
| `/transactions` | 268, prose 104 | 295, prose 125 | **312, prose 140** |

**Lecture honnête.**
- **La prose baisse** sur la fiche (−38 mots sur l'Aperçu, −38 sur le Graphique), Marchés (−21), Trader avec instrument (−61) et Portefeuilles (−48). Rien n'a été retiré : ces mots sont derrière ⓘ, à un clic, et lus par les lecteurs d'écran à la demande.
- **L'objectif « prose au niveau d'avant EXT-226 » n'est pas atteint** sur Marchés (397 contre 234) ni sur Portefeuilles (508 contre 69). Ces pages montrent beaucoup plus de données qu'avant : avant EXT-228, `/portfolios` n'était qu'une liste de portefeuilles. Ce qui reste compté comme « prose » est fait surtout de titres de cartes, de noms d'instruments et de places, de contextes de chiffres, de lignes de tableaux : le retirer, ce serait retirer des données.
- **L'Historique gagne des mots** (+17) : le bouton « Ouvrir » de chaque ligne et le sélecteur « Colonnes ». Ce sont des commandes, pas de la prose ajoutée.
- **Trader sans instrument** : +2 mots, la pastille de l'instrument choisi.

### Captures

Toutes sont prises sur la plateforme réelle, avec l'image finale, au format WebP :
- **fiche instrument** : avant / après EXT-230 dans `docs/rapport/captures/fiche-instrument/{avant,apres}/` (KO et SIAME, huit onglets, à 1 440 et 390 px) ; après EXT-231, l'Aperçu et le Graphique de KO à 1 440, 1 024, 768 et 390 px dans `docs/rapport/captures/finitions/apres/` ;
- **les quatre pages** : avant = `docs/rapport/captures/pages-trading/apres/` (état à la fin d'EXT-229) ; après = `docs/rapport/captures/finitions/apres/`, à 1 440, 1 024, 768 et 390 px, avec `mesures-pages.json` et `mesures-fiche.json`.

Aucune capture ne montre d'erreur de console, et aucune page ne déborde à 390 px.

## 6. Critique de design, et ce qui a été corrigé

Les trois sous-agents de la session ayant servi à la mission précédente, la critique est faite sans sous-agent : j'ai regardé chaque capture avec la grille de `docs/02` §11. C'est une relecture moins indépendante : je relis mon propre travail.

**Défauts trouvés et corrigés :**
- **Historique, débordement de 437 px à 1 024 px** (21 px à 1 440). Le texte pour lecteur d'écran des boutons « Ouvrir » est positionné en absolu ; le cadre défilant du registre n'étant pas positionné, ce texte s'en échappait et élargissait la page. Le cadre est `relative`. Vérifié ensuite à 1 440, 1 024, 768 et 390 px sur les cinq pages.
- **Portefeuilles, nom coupé** dans le sélecteur « Portefeuille affiché » (« Concours : Concours de la promotior »). Il prend la largeur du nom le plus long.
- **Marchés, valeurs désalignées** dans la rangée de huit chiffres : « Matières premières » et « Valeurs réelles » tenaient sur deux lignes à 1 440 px, et la bulle ⓘ abaissait sa valeur à 1 024 px. Chaque libellé réserve la hauteur de sa bulle et deux lignes.
- **Double ⓘ** sur l'alerte de prix de la fiche et sur l'agenda compact, comme sur le carnet d'ordres : une seule bulle.

**Laissés, avec leur raison :**
- noms et secteurs coupés par « … » dans le tableau de Marchés à 1 024 px (« JPMorg… », « Technologies de… ») : c'est la colonne du tableau à 8/12, telle que livrée par EXT-226 ; le nom complet est dans la fiche, à un clic ;
- nom du portefeuille coupé dans le sélecteur du ticket, sur téléphone : c'est une liste native, qui montre le nom entier à l'ouverture ;
- l'étiquette du haut de l'échelle des prix, coupée par le bord du graphique de performance : c'est le rendu de la bibliothèque de graphiques, sur toutes les pages.

## 7. Vérification (ADR-032 : vérification locale, minutes de CI épuisées)

| Mission | Lint, types, Vitest | Interface | Infra, Dali | Images (retour) | Série réelle |
|---|---|---|---|---|---|
| EXT-230 | ✅, 1 815 | 464 | 54, 119 | web `dfd6e10f5e15` (`retour-ext230`) | **295 réussis**, 2 échecs : mon test attendait `?onglet=apercu` pour l'onglet par défaut (corrigé) et un délai de la Salle des jeux (machine en swap) ; fichiers rejoués : 11 réussis ; écrans d'administration rejoués seuls : réussis ; budget de requêtes seul : 8 réussis |
| EXT-231 | ✅, 1 820 (commit final) | 464, trois fois (code, puis chaque correction) | 54, 119 (corpus inchangé : il ne garde que le début de chaque ADR) | web `036cc46db310` (`retour-ext231` = image d'EXT-230 ; `en-ligne-ext231`) ; core-api inchangé | **296 réussis**, 1 échec : `portfolios.spec.ts` lisait une phrase « À retenir » passée derrière ⓘ, que ma recherche dans `e2e/` avait manquée (corrigé, fichier rejoué : 4 réussis) ; budget de requêtes seul : 8 réussis |

**Après la série, trois corrections issues de la critique des captures** (alignement de la rangée de chiffres, deux bulles ⓘ fusionnées) ont été reconstruites et remises en ligne. Sur l'image finale, ont été relancés :
- Vitest complet (1 820), la suite d'interface (464) ;
- sur la plateforme réelle, les parcours de Marchés, des notifications (alerte de prix), du responsive, des portefeuilles, du trading et de l'historique (51 réussis), puis le budget de requêtes (8 réussis).

La série complète n'a pas été relancée pour ces trois corrections de mise en page : elles ne touchent ni les données ni la navigation, et les parcours qui ouvrent les cartes modifiées ont été rejoués.

La CI est à rejouer sur les PR #79 et #80 dès le retour des minutes (ADR-032).

## 8. Tests existants modifiés, et pourquoi

Aucun test supprimé, affaibli ou sauté.

**Tests ajoutés :**
- `overview-previews.test.ts` (aperçus, verdict face à la référence naïve) et le parcours « la fiche ouvre ses huit onglets » (KO et SIAME) ;
- `markets-overview.test.ts` (`countsByClass`) ;
- `TransactionsPage.test.tsx` (détail d'une exécution, choix des colonnes) ;
- `TradePage.test.tsx` (validité, seuil franchi, dernier changement d'un ordre) ;
- `calendar.test.ts` et `EconomicCalendarCard.test.tsx` (prochaine publication à l'heure annoncée, agenda compact sans doublon).

| Test | Modification | Raison |
|---|---|---|
| `InstrumentPage.test.tsx` — « seul l'onglet ouvert lit ses données » (EXT-23) | Vérifie le fil d'actualités au lieu des bougies et des fondamentaux | Contenu déplacé : l'Aperçu porte désormais le graphique et lit à l'approche les données de ses aperçus (ADR-102 D5) |
| `MarketsLive.test.tsx` — chiffres de la séance | Lus dans la région « Chiffres de la séance » | Contenu déplacé : de la carte Cotation vers la rangée sous le graphique |
| `src/test/fake-market.ts` | Réponse de bougies par défaut pour chaque fiche | Nouvelle demande de l'Aperçu (infrastructure des tests) |
| `e2e/markets.spec.ts` — nouveau test des huit onglets | L'Aperçu, onglet par défaut, est attendu sans `?onglet=` dans l'adresse | Correction de mon propre test, avant la fusion d'EXT-230 |
| `InstrumentChartCard.test.tsx` — sources du graphique | La licence est lue dans la bulle « Licence : Yahoo Finance (graphique journalier) » | Contenu déplacé derrière ⓘ |
| `PortfoliosPage.test.tsx` — synthèse | Ouvre la bulle « À retenir » de la région « Synthèse » avant de lire la phrase | Contenu déplacé derrière ⓘ |
| `e2e/portfolios.spec.ts` — « un nouveau client ouvre, renomme et réinitialise ses portefeuilles » | Ouvre la bulle « À retenir » de la région « Synthèse », lit « Tout est encore en liquidités » dans la bulle (la bulle met une majuscule) | Contenu déplacé derrière ⓘ ; trouvé par la série réelle, pas par ma recherche dans `e2e/` |

## 9. Limites restantes

- **Prose** : en baisse, mais pas au niveau d'avant EXT-226 sur Marchés et Portefeuilles (§ 5). Y arriver demanderait de retirer des données.
- **Lighthouse de la fiche à 92**, sous l'objectif de 95 (seuil de 90 tenu).
- **Critique de design sans sous-agent** (limite de trois par session, déjà atteinte) : relecture moins indépendante.
- **Marchés reste à 8/4** (le tableau perdrait une colonne à 7/12).
- **Pas de frais par ordre** ni de « Statut » dans l'Historique : ces données n'existent pas là où la demande les plaçait (§ 4).
- **Trader, CLS 0,020** : l'instrument de l'en-tête arrive avec sa cotation.
- **Machine sous pression** (swap) pendant les séries du soir : les premiers passages Lighthouse sont toujours froids, la médiane varie de deux points.

## 10. Questions probables du jury

**Pourquoi la fiche a-t-elle plus de mots qu'avant, alors que la demande voulait moins de prose ?**
L'Aperçu porte maintenant le graphique et un résumé de quatre onglets : il montre plus de données. La prose qui l'accompagne est la sienne (titres, sources, « Voir l'onglet »). Les explications longues sont derrière ⓘ, et les autres onglets n'ont pas changé.

**Un aperçu de prédiction ne pousse-t-il pas l'élève à suivre le modèle ?**
L'aperçu donne toujours l'intervalle à 80 %, pas seulement le prix attendu. Il dit si le modèle fait mieux que la référence naïve, ou non, en toutes lettres. Il finit par « Aide à la décision, pas un conseil en investissement. » Quand aucun modèle n'est entraîné, il le dit ; il n'affiche rien d'autre.

**Pourquoi avoir déplacé « Suivre » et « Trader » au lieu de les laisser dans l'en-tête ?**
Pour qu'ils restent à portée pendant tout le défilement, téléphone compris. Les copier aurait créé deux liens « Trader KO » identiques : un lecteur d'écran ne saurait pas lequel choisir.

**La fiche ne fait-elle pas trop de requêtes maintenant que l'Aperçu résume quatre onglets ?**
Non. Les aperçus sont sous la ligne de flottaison : ils ne lisent leurs données qu'à l'approche (ADR-094). Au premier affichage, l'Aperçu fait 8 requêtes, sous le budget de 15, sans réponse 429. Les onglets non ouverts (fil d'actualités, signaux, notes de risque, liens) ne lisent rien.

**Pourquoi pas de frais dans le tableau des ordres ?**
Un ordre n'a pas de frais ; ce sont ses exécutions qui en ont. Un ordre exécuté en trois fois a trois frais. Le serveur ne donne pas de total par ordre. On aurait pu additionner côté navigateur, mais ce serait un calcul financier hors du serveur, que rien ne teste. Les frais restent où ils sont vrais : dans l'Historique, exécution par exécution, et dans l'analyse de l'ordre.

**Pourquoi Marchés n'est-il pas passé à 7/5 ?**
La demande disait « si le tableau reste lisible ». À 7/12, le tableau perdait sa colonne « Devise » : ses colonnes suivent sa largeur (requêtes de conteneur), et une colonne trop étroite échouait au test d'accessibilité de taille de cible. Une donnée perdue coûte plus qu'une proportion.

**Pourquoi le pied du ticket n'est-il plus collé sur téléphone, alors qu'une décision antérieure (ADR-049) l'avait voulu ?**
Sur un écran de 390 px de large, il occupait le tiers bas de l'écran pendant toute la saisie et cachait les champs de protection. Le bouton d'envoi reste juste sous le total. La décision est tracée (ADR-102 D9), avec ce qu'elle remplace.

**Comment savez-vous que rien n'a été perdu ?**
Par l'inventaire de l'ADR-102 : chaque élément de l'ancienne fiche a une ligne et un nouvel emplacement. Les tests vérifient ces emplacements, et un parcours sur la vraie plateforme ouvre les huit onglets d'un instrument réel et d'un instrument simulé.

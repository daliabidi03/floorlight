# ADR-101 — Les pages Marchés, Trader, Portefeuilles et Historique en terminal

- **Statut :** accepté le 21/11/2026, décisions prises en autonomie (demande [`docs/demandes/2026-11-21-pages-trading.md`](../demandes/2026-11-21-pages-trading.md)).
- **Exigences :** EXT-226 (Marchés), EXT-227 (Trader), EXT-228 (Portefeuilles), EXT-229 (Historique).
- **Prolonge :** ADR-094 (requêtes par page, blocs différés), ADR-096 (design system), ADR-099 (texte derrière ⓘ), ADR-100 (terminal de risque bancaire).

## D1 — Une seule grammaire d'en-tête, sans image d'archive (exception à EXT-108)

**Contexte.** EXT-64 et EXT-108 placent une vignette ou un bandeau d'archive dans l'en-tête de chaque page. La demande les retire de ces quatre pages : ce sont des pages de données.

**Choix.** Un composant partagé, `WorkspaceHeader` : fil d'Ariane (`Breadcrumb`), grande icône Lucide dans une pastille, titre, nature des données, actions ; il passe `isDataFirst` à l'en-tête commun (EXT-87), qui retire bandeau et vignette, comme au tableau de bord (EXT-134). Le terminal de risque (EXT-212) l'utilise aussi : son en-tête est rendu à l'identique. EXT-108 reste vrai pour les autres pages de l'application ; ces quatre pages en sont l'exception, voulue par la demande.

## D2 — Marchés : le catalogue défile dans son cadre

**Contexte.** La liste virtuelle des 1 105 instruments suivait le défilement de la page et grandissait à la demande : rien ne pouvait être placé sous elle (la page faisait 15 950 px de haut une fois parcourue).

**Choix.** La liste défile dans son propre cadre (au plus 37rem et 70 % de l'écran ; 55 % sur un téléphone, pour garder de quoi faire défiler la page à côté). L'en-tête du tableau reste en haut du cadre ; la page suivante arrive toujours à l'approche de la fin. Les colonnes suivent la largeur de la liste (requêtes de conteneur), pas celle de l'écran : dans 8 colonnes sur 12, la liste est plus étroite que l'écran. Ligne compacte de 60 px dès la tablette (76 px sur un téléphone, où la variation passe sous le cours). Le statut de cotation (état de la place) et l'origine et le délai du cours restent dans les cellules de la place et du cours.

## D3 — Marchés : les logos au rythme du quota (corrige 426 réponses 429)

**Constat.** Mesure avant (`task requests:measure`) : en parcourant toute la page, 848 images sans jeton et **426 réponses 429**. Les logos sont servis sans jeton : le gateway les compte dans le quota de l'adresse IP (20 par seconde, rafale de 80, ADR-005), que le bandeau des cotations entame déjà (62 logos).

**Choix.** Un seau de jetons côté navigateur (`logo-pacer.ts`) : 10 logos tout de suite, puis 8 par seconde ; une ligne sortie de l'écran avant son tour rend sa place ; un logo déjà chargé (cache HTTP d'un an) passe sans attendre. Un rond vide de même taille le précède : rien ne bouge. Seules les listes de Marchés l'utilisent (catalogue, veille) : les pages publiques et le bandeau ne changent pas (identiques au pixel près). Le quota du gateway n'est pas relevé : c'est une protection, pas un défaut.

## D4 — Marchés : la veille, avec des données qui existent

- **Plus fortes hausses et baisses :** une page de 5 instruments du catalogue, triée par le serveur sur la variation depuis la clôture de la veille (tri EXT-22) et filtrée sur le sens (`dayMove`) ; une liste de hausses ne montre jamais une baisse. L'appel existant `/quotes/movers` (core-api) mêle hausses et baisses en valeur absolue : il n'a pas été retenu.
- **Instruments les plus actifs :** **non affiché**. Le volume n'existe que dans les bougies d'un instrument ; le catalogue ne le connaît pas, et le serveur ne trie pas sur lui. Noté dans le rapport, section « Demandé mais sans donnée ».
- **Mini-graphiques de tendance :** non affichés dans la veille : chacun coûte un appel par instrument (15 lignes), au-delà du budget de 15 requêtes au premier affichage. Le graphique « Évolution du cours » est en dessous.
- **Liste de suivi vide :** « Aucun instrument suivi. » et un bouton « Suivre un instrument » qui place le curseur dans la recherche du catalogue ; aucun instrument n'y est mis à la place de l'utilisateur.

## D5 — Marchés : quatre chiffres lus dans les totaux du serveur

Instruments (dont indices), actions (et nombre de secteurs représentés : seules les actions en ont), places **en séance** (`OPEN` seulement, la pré-ouverture n'est pas une séance) et la prochaine séance, part réelle du catalogue entier (EXT-60). Les totaux viennent d'**une page d'une ligne** du catalogue, sans filtre : le serveur y joint le nombre d'instruments, les comptes par classe et par secteur et la part réelle. Les places viennent de la liste déjà chargée. Calcul : `markets-overview.ts`, testé. La première version comptait le catalogue entier (1 105 instruments, 380 Ko) : voir D8.

## D6 — Marchés : l'évolution d'un cours et les actualités, sous la ligne de flottaison

- **Graphique :** l'instrument montré à l'ouverture est le premier que je suis, sinon le premier indice du catalogue d'origine ; jamais un instrument choisi au hasard. Unités de temps du graphique de la fiche (UI-07), infobulles de Lightweight Charts, sources citées. Sous le graphique, les chiffres de la période affichée : dernière clôture, plus haut, plus bas, variation simple (F-ANA-12, la même variation que la phrase « À retenir » de la fiche).
- **Actualités et agenda :** les composants existants (`LatestHeadlines`, calendrier compact) ; ils lisent le cache du fil complet et du calendrier complet des onglets quand il est frais : aucun appel répété. Le fil complet garde son comportement (un filtre qu'on retrouve est redemandé).
- Le bloc est différé (ADR-094) : il ne coûte rien au premier affichage.

## D7 — Marchés : la mesure des mots

Avant : 341 mots visibles, dont 234 de prose (le catalogue seul était à l'écran ; actualités et économie dans leurs onglets). Après : la page montre en plus la veille (noms d'instruments), trois titres d'actualité et l'agenda. Les titres d'actualité et les intitulés de publications sont des **données** (titres d'éditeurs, publications officielles), comptés comme de la prose par la mesure : le rapport donne la mesure brute et la mesure sans ces données. Les phrases d'explication des cartes de la rangée d'analyse passent derrière ⓘ ; la ligne de part réelle (EXT-60) est devenue une case chiffrée.

## D8 — Marchés : le premier affichage ne lit que ce qu'il montre

**Constat.** Lighthouse téléphone de `/markets` : **87 avant la refonte** (déjà sous la cible de 90), 85 après la première version. Deux charges inutiles au premier affichage : le catalogue entier (380 Ko de JSON, analysé sur le fil principal), qui ne servait qu'au filtre des actualités et aux comptes ; la bibliothèque de graphiques (174 Ko), importée par le graphique pourtant différé.

**Choix.** Les comptes viennent des totaux du serveur (D5) ; le catalogue entier n'est lu que par l'onglet Actualités, le graphique différé et la liste de suivi quand elle n'est pas vide ; le graphique et sa bibliothèque sont chargés à l'approche du bloc (`React.lazy`). Résultat : **94**, accessibilité 100, CLS 0 ; 10 à 11 requêtes au premier affichage, aucune réponse 429.

## D9 — Marchés : une colonne « Devise » seulement quand la liste a la place

**Constat (série réelle).** Dans 8 colonnes sur 12 (690 px à 1 440 px), la colonne « Devise » de 3,25rem ne tenait ni son libellé, ni son bouton de tri, ni sa bulle ⓘ : le bouton de tri faisait 16 px de large (axe-core `target-size`, WCAG 2.5.8 ; quatre parcours en échec). Six en-têtes avec tri et bulle demandent environ 750 px.

**Choix.** Quatre colonnes dès 32rem, le secteur dès 40rem, la devise dans sa colonne dès 52rem ; avant, la devise est écrite à côté du cours (« 96,99 USD ») : la donnée reste visible, aucune cible n'est réduite. La variation a une largeur fixe de 7rem (libellé, tri et bulle). Le tri par devise reste dans sa colonne quand elle est là, et le filtre par devise dans « Filtres ».

## D10 — Trader : « Terminal de trading », sans rien retirer au ticket

- **Titre :** « Terminal de trading », comme le demande la demande (en français) ; `navigation.ts` suit. Le bouton global « Passer un ordre » garde son nom (c'est une action).
- **En-tête :** exécution simulée, portefeuille actif et état de la place de l'instrument choisi (badge de séance). L'aide reste le guide des types d'ordres, dans le ticket.
- **Bande de suivi :** les instruments négociables de ma liste de suivi (6 au plus), au dernier cours et à la variation, avec l'origine du cours (règle d'or 19) ; un clic les met dans l'ordre ; le bouton ne porte que le symbole (son nom : « Choisir KO (Coca-Cola) »), le cours est lu à côté (axe-core `label-content-name-mismatch`). Vide : « Aucun instrument suivi. » et un lien vers les marchés. Pas de mini-graphique (un appel par instrument).
- **Terminal :** le ticket (5 colonnes sur 12 dès 1 280 px, à côté de l'analyse ; plus étroit, ticket puis analyse l'un sous l'autre, car à 1 024 px l'analyse à côté était écrasée) reste à l'écran pendant qu'on parcourt le graphique et le carnet (collant, défilement interne, bouton toujours visible) ; il contient déjà tout ce que liste la demande (portefeuille, instrument, sens, type, validité, quantité, protection, raison, coût, frais, total, bouton, feu de risque avec niveau, VaR avant/après, exposition, alertes) : il n'est pas réécrit. L'analyse du marché (7 colonnes) est le graphique de la fiche de l'instrument (unités de temps, volume, indicateurs) et son carnet simulé ; elle suit l'instrument du ticket. Sans instrument choisi, un état vide, sans image d'archive : aucun instrument n'est choisi à la place de l'utilisateur.
- **Ordres :** une colonne par donnée (instrument, sens, type et prix demandés, exécuté / total, prix d'exécution, statut, actions) ; achat et vente distingués par une pastille (flèche, mot, couleur). Un filtre par issue : tous, en cours, exécutés, arrêtés (annulés, refusés ou expirés), avec le nombre d'ordres de chacun. Les phrases d'explication (exécution des ordres en attente, ordre au marché, ordre à cours limité) passent derrière ⓘ.
- **Bas de page :** la hauteur d'une notification sous les ordres : la dernière ligne et ses boutons « Modifier », « Annuler » remontent au-dessus de l'avis « Ordre modifié » (série réelle : le bouton était couvert).
- **Non traités ici (composants communs à d'autres pages) :** le carnet d'ordres (deux bulles ⓘ, licence répétée), la barre d'outils du graphique, le libellé du portefeuille coupé dans la liste à 390 px, le pied collant du ticket sur un téléphone ; le tableau des ordres défile dans sa zone sur un téléphone, comme avant (des cartes changeraient sa nature de tableau, qu'attendent les parcours).

## D11 — Portefeuilles : un portefeuille affiché à la fois, jamais d'addition

- **Synthèse :** une carte par portefeuille (le composant existant `PortfolioCard`, même taille pour tous), chacun dans sa devise ; « Afficher » met ce portefeuille au centre (la carte affichée dit « Affiché », sans second bouton plein), « Portefeuille affiché » le choisit aussi dans l'en-tête. Seul, un portefeuille n'a pas de carte de synthèse : son nom, au-dessus de ses chiffres, mène à sa fiche. Aucun total n'additionne deux portefeuilles (devises et capitaux différents).
- **Le portefeuille affiché :** quatre chiffres (valeur totale, performance depuis le début, valeur investie et capital de départ, liquidités et leur part), la performance (8 colonnes, courbe et indice de référence existants) et, à côté (4 colonnes), la répartition en anneau puis l'exposition par devise et les transactions récentes, chacune à sa hauteur naturelle (critique de design : des cartes étirées restaient vides) ; la répartition : une part par classe d'actifs détenue, liquidités comprises, la valeur totale au centre, montant et part dans la légende ; les parts sont celles du serveur, la somme des montants redonne la valeur totale (test). La couleur suit la classe (les rayons du spectre), jamais son rang. Puis, différés : les positions et le risque, sur toute la largeur (à 5 colonnes sur 12, la VaR était coupée : « 415,07 U »). La demande plaçait transactions et risque côte à côte en 7/5 : le risque a besoin de la largeur.
- **Positions :** une colonne « Poids » (F-PRF-04 : valeur de la position, déjà convertie, sur la valeur totale) et un filtre par classe d'actifs détenue. La fiche complète (`/portfolios/:id`) garde tout le reste (habitudes, filtre islamique, rapport hebdomadaire, répartition par devise, limites, alertes, recommandations, journal).

## D12 — Historique : des chiffres exacts, aucun montant additionné

- **Chiffres :** nombre de transactions, achats, ventes (chacun compté par le serveur avec les filtres de la page, une page d'une ligne), dernière exécution ; chaque case dit « Avec vos filtres » ou « Toute la période ». Un sens déjà filtré ne coûte aucun appel (son compte est celui du tableau, l'autre vaut 0).
- **Volume total exécuté :** **non affiché**. Chaque transaction est dans la devise de cotation de son instrument (USD, EUR, TND…) : les additionner mélangerait des devises. L'API ne donne pas de total ; l'export CSV en écrit un par devise de portefeuille. Noté dans « Demandé mais sans donnée ».
- **Statut :** non proposé comme filtre : l'historique ne contient que des exécutions (un ordre non exécuté n'y est pas) ; les statuts des ordres sont dans le Trader.
- **Synthèse repliable :** non ajoutée : la répartition achats / ventes est dans les chiffres ; volume par période, répartition par portefeuille et frais cumulés n'ont pas d'agrégat dans l'API (et les frais sont en plusieurs devises).
- **Dictionnaire des colonnes :** lu dans un panneau latéral (le CSV du serveur, relu par `parseCsv`, testé), le fichier restant téléchargeable ; il n'est demandé qu'à l'ouverture.
- **Filtres :** sur une ligne avec leurs deux boutons dès 1 536 px, les boutons dessous entre 1 280 et 1 535 px (à 1 440 px, une seule ligne coupait les choix : « Tous mes port… ») ; sur un téléphone, derrière le bouton « Filtres » existant (`PhoneFolded`), qui tient le rôle du tiroir.
- **Registre :** le tableau existant (tri par le serveur, pagination, en-tête collant dans sa zone, devise de chaque montant), le sens en pastille (flèche, mot, couleur, comme au Trader), le type d'ordre sur une ligne.

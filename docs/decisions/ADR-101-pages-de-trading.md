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

## D5 — Marchés : quatre chiffres sans nouvel appel

Instruments (et négociables), actions (et nombre de places), places **en séance** (`OPEN` seulement, la pré-ouverture n'est pas une séance) et la prochaine séance, part réelle du catalogue entier (EXT-60). Les trois premiers sont comptés sur le catalogue et les places déjà chargés (`markets-overview.ts`, testé) ; la part réelle est celle que le serveur joint à chaque page du catalogue (ici, celle de la liste des hausses).

## D6 — Marchés : l'évolution d'un cours et les actualités, sous la ligne de flottaison

- **Graphique :** l'instrument montré à l'ouverture est le premier que je suis, sinon le premier indice du catalogue d'origine ; jamais un instrument choisi au hasard. Unités de temps du graphique de la fiche (UI-07), infobulles de Lightweight Charts, sources citées. Sous le graphique, les chiffres de la période affichée : dernière clôture, plus haut, plus bas, variation simple (F-ANA-12, la même variation que la phrase « À retenir » de la fiche).
- **Actualités et agenda :** les composants existants (`LatestHeadlines`, calendrier compact) ; ils lisent le cache du fil complet et du calendrier complet des onglets quand il est frais : aucun appel répété. Le fil complet garde son comportement (un filtre qu'on retrouve est redemandé).
- Le bloc est différé (ADR-094) : il ne coûte rien au premier affichage.

## D7 — Marchés : la mesure des mots

Avant : 341 mots visibles, dont 234 de prose (le catalogue seul était à l'écran ; actualités et économie dans leurs onglets). Après : la page montre en plus la veille (noms d'instruments), trois titres d'actualité et l'agenda. Les titres d'actualité et les intitulés de publications sont des **données** (titres d'éditeurs, publications officielles), comptés comme de la prose par la mesure : le rapport donne la mesure brute et la mesure sans ces données. Les phrases d'explication des cartes de la rangée d'analyse passent derrière ⓘ ; la ligne de part réelle (EXT-60) est devenue une case chiffrée.

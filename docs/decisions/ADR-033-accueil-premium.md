# ADR-033 — Page d'accueil premium

- **Statut :** accepté le 05/11/2026. Validé par l'utilisateur le même jour, avec deux retraits : le plancher de lumière (D3) et la section « Un ordre a un prix » (D1). La vidéo seule, en boucle permanente, reste en fond.
- **Exigences concernées :** UI-01, EXT-11, NFR-01, NFR-02, NFR-03, NFR-10 ; règles d'or 6, 15 et 18.
- **Liens :** [ADR-030](ADR-030-direction-verre-et-lumiere.md) (direction, gardée et poussée plus loin), [ADR-029](ADR-029-site-public.md) D3 (cours de fournisseurs tiers), [`docs/02`](../02-design-et-ux.md) §2 et §13.

## Contexte

L'utilisateur garde la direction « Verre et lumière » et veut aller beaucoup plus loin : vidéo réelle, élément innovant relié aux vraies données, sections moins basiques, sources officielles visibles au survol, logo professionnel.

## D1 — Des sections qui ne se ressemblent pas

Titres courts, une phrase utile au plus. Chaque section a sa propre composition : un chiffre géant à la vraie échelle des actions, un graphique et sa liste, deux classements, une planète qui déborde de l'écran, un grand rendement à côté d'un tableau, une carte et un calendrier, un grand titre et ses suivants, trois dessins décalés.

Les textes de méthode restent sur la page « Sources et méthodologie » et dans les fiches.

**Retrait du 05/11/2026 :** la section « Un ordre a un prix » (le ticket d'exécution) est retirée à la validation de l'utilisateur.

## D2 — La vidéo de fond

| Option | Pour | Contre |
|---|---|---|
| **Port de Hong Kong de nuit, Lam Bill, Pexels (retenue)** | une vraie place financière ; l'eau reçoit le plancher de lumière, le ciel reçoit le titre ; vue de loin, aucune marque lisible | tourné à une place précise |
| Tours d'Indianapolis, Pexels | sobre | enseigne de banque lisible, écarté |
| Écran de cotation, Pexels | très « finance » | logo d'une plateforme réelle lisible à l'écran, écarté |
| Wikimedia Commons | licence libre | aucune vidéo pertinente trouvée |

**Licence vérifiée le 05/11/2026** sur `pexels.com/license` : usage gratuit, modification permise, attribution non requise. Interdits respectés : ne pas revendre de copies, ne pas suggérer l'approbation d'une marque, ne pas redistribuer sur une banque d'images. Le crédit reste affiché, par choix.

**Technique :** nuit seulement (34,5 s à 47,5 s de l'original), recadrée pour retirer la rambarde, boucle en fondu enchaîné de 1,2 s. Grand écran : WebM 2,1 Mo et MP4 1,5 Mo ; téléphone : 0,8 et 0,5 Mo. L'image fixe s'affiche d'abord ; la vidéo arrive une fois la page au repos. Avec « réduire les animations », ou sur une connexion économe ou lente, l'image reste. Détails et reproduction : `docs/medias-accueil.md`.

**Conséquence sur EXT-11 :** la planète quitte le premier écran pour une section à elle. Elle reste sur la page d'accueil, mais n'est plus son fond. `docs/01` n'est pas modifié sans demande de l'utilisateur : point à valider.

## D3 — Le plancher de lumière (retiré à la validation)

**Décision de l'utilisateur du 05/11/2026 :** l'effet est retiré du premier écran, le chiffre des instruments cotés et l'état des places sont gardés. La description ci-dessous reste pour l'historique.

**L'idée :** *Floorlight*, la lumière du *trading floor*. Sur l'eau du port s'étend un plancher en perspective. Chaque point est un instrument réel du catalogue, rangé par place d'ouest en est. Il s'allume quand sa place est ouverte. La lumière traverse donc le plancher au fil de la journée, et le week-end la salle s'éteint.

| Option | Pour | Contre |
|---|---|---|
| **Plancher de lumière (retenue)** | propre au nom ; aucune page comparable ne le montre ; vrai à chaque instant ; aucun cours de tiers | moins spectaculaire qu'un fil de cotations |
| Vraies cotations qui défilent sur la vidéo | la proposition de l'utilisateur | un visiteur n'a droit qu'aux cours simulés et aux obligations calculées (ADR-029 D3) : 979 instruments sur 1 082 sont réservés. Le fil montrerait surtout du simulé, ou enfreindrait les conditions de Yahoo Finance |
| Planète qui réagit au marché | déjà sur le site | même limite ; une variation du jour est un cours réservé |

**Pourquoi c'est honnête :** l'état d'une place vient de ses horaires publiés et de ses jours fériés, des faits publics. Le scintillement ne touche que les points allumés et ne représente aucune cotation : il est décoratif, et le chiffre écrit à côté ne dépend pas de lui.

**Technique :** Canvas 2D, sans bibliothèque ; la géométrie est dans des fonctions pures testées (`utils/light-floor.ts`). Le plancher ne se redessine que si l'état d'une place change. Le scintillement tourne à 20 images par seconde au plus et s'arrête hors de l'écran, page cachée ou avec « réduire les animations ». Sous la souris ou le doigt, le plancher nomme la place. Pour le clavier et les lecteurs d'écran, les mêmes informations sont dans les chiffres écrits et dans la fiche « places ouvertes ».

## D4 — Sources officielles, datées, au survol

- `SourceHint` ouvre une fiche au survol, au focus clavier et au toucher : nom de la source, date de la donnée, date et heure de récupération, lien « source » vers le site d'origine, dans un nouvel onglet. Au clavier, Entrée entre dans la fiche, Échap revient au chiffre, Tab passe au suivant.
- Dans un tableau, une seule fiche par ligne suffit pour le clavier, pour ne pas multiplier les arrêts de Tab.
- Un chiffre calculé par Floorlight dit comment en une phrase et cite les sites officiels de ses données de départ.
- `market-engine` donne ces origines : `officialOrigin` pour chaque place, `origins` pour chaque classe d'actifs (sites des places, courbes officielles, banques centrales), `catalogueBuiltAt`.

**Limites, dites dans les fiches :**
- Les listes de constituants viennent de Wikipédia (CC BY-SA) : les fournisseurs d'indices vendent les leurs (ADR-016). Le lien « source » mène à la place de cotation de l'instrument, et la fiche nomme Wikipédia comme origine de la liste.
- Un cours simulé n'a pas de source officielle : la fiche le dit, avec le badge « Simulé », et cite la place.
- La date de récupération d'un site de place est sa dernière lecture par la vérification des liens : le libellé dit « Site relu le », pas « Récupérée le ».

**Test automatique :** `e2e/public-links.spec.ts` survole chaque chiffre de la page, puis vérifie chaque lien : HTTPS, externe, ouvert dans un nouvel onglet, mot « source », site du registre, ni 404 ni 410 ni domaine disparu sur le réseau réel.

## D5 — Couleurs

Ajout de quatre encres (`--night-*`) et d'un champagne (`--gold`) pour les détails précieux. Le champagne n'est pas une couleur de marché : il ne dit ni gain, ni perte, ni classe d'actifs. Assombri en thème clair (`#806014`), il garde 4,5:1 au moins, vérifié par `tokens.test.ts`. Gain, perte, alerte et rayons ne changent pas.

Le premier écran reste de nuit dans les deux thèmes ; une aube colorée le relie au thème choisi. Appliqué d'abord à l'accueil ; le reste du site suit après validation.

## D6 — Logo

Trois pistes dans `docs/captures/design/logo/`. **Retenue : le F en dalles.** Un F posé au sol, dalle par dalle, vu en perspective ; la dalle du fond s'allume. Il dit le plancher, la lumière et l'initiale, tient en une couleur et se lit à 16 px dans sa version pleine. Logotype dessiné d'après Sora (OFL), le point du i est la même lumière.

**Limite :** la comparaison aux marques de la finance est un contrôle visuel fait par moi, pas une recherche d'antériorité de marque.

## D7 — Pied de page et dessins

Pied de page refait : logo, promesse, navigation, sources officielles lues dans l'API, à l'approche seulement ; avertissement, projet ESPRIT et crédits des médias. Trois dessins originaux pour « Comprendre, s'exercer, mesurer » : ils montrent une idée, ils ne décorent pas.

## D8 — Avertissement (NFR-10, décision de l'utilisateur)

Le bandeau quitte la page d'accueil. L'avertissement reste discret dans le pied de page, et dans l'espace connecté avant le premier ordre (bandeau de l'application). Les autres pages publiques gardent leur bandeau.

## Mesures finales (05/11/2026, plateforme réelle, Nginx, HTTP/2)

Mesures prises avant le retrait du plancher : elles sont refaites sur le commit fusionné, voir le journal.

| Mesure | Avant allègement | Final |
|---|---|---|
| Lighthouse mobile, Performance (3 passages) | 86 (61, 86, 89) | **90 (85, 90, 91)** |
| Accessibilité | 100 | **100** |
| CLS | 0,020 | **0** |
| Temps de blocage | 310 ms | 170 ms |
| Poids au premier chargement | 1 178 Ko | 404 Ko |

**Ce qui a compté :** le plancher dessiné par tranches, après le repos de la page ; sur téléphone, la vidéo au premier geste ou après 5 s, comme la planète ; la hauteur du plancher en CSS ; un même élément pour le chiffre avant et après son arrivée.

**Limite :** la médiane est au seuil, sans marge, et la note suit la charge de ce poste : 91 et 93 sur deux séries à charge 7 à 9, 83 sur une série à charge 11. La mesure ci-dessus est celle de la version finale, à charge 7.

Trace `chrome-devtools` sur téléphone simulé (processeur ÷ 4, 4G rapide) : 541 images en 9 s, pire image 18 ms, aucune tâche longue, aucun décalage, console vide, une image de vidéo perdue au démarrage. La carte graphique reste celle du Mac : le coût sur un vrai téléphone d'entrée de gamme n'est pas mesuré.

**Trouvé à la validation :** les squelettes de six sections étaient moins hauts que leur contenu, de 20 à 335 px : sur un réseau lent, la page sautait. Chaque section réserve désormais sa hauteur chargée (`utils/reserved-heights.ts`), et un parcours retient les réponses pour le vérifier à trois largeurs (`e2e/home.spec.ts`). La hauteur de la carte du grand graphique est fixe, et la réservation des actualités vaut pour le pire cas : des titres qui remplissent leurs lignes.

## Relecture par le sous-agent critique

Douze remarques, toutes traitées : carte de secours du globe, grand titre trop grand, chevauchement sur téléphone, pastilles et taux ambigus, raccord du premier écran, en-tête hors grille, plancher écrasé sur écran étroit, ticket ouvert, calendrier, bloc marché, titres identiques, légende sur les rayures. Effets sur le reste du site : les pastilles n'empruntent plus ni vert ni rouge, et une variation de taux n'est plus colorée en gain ou en perte sur l'accueil.

## Conséquences

- Le ticket s'additionne : l'API donne `marketValue`, la valeur avant tout coût.
- Hauteur de la page : environ 10 000 px à 1 440 px, contre 4 859 px en passe 3. C'est le prix des grands titres et du vide demandés ; à surveiller, l'essentiel restant dans les premiers écrans.

# ADR-071 — La partie publique : un rôle par page, la barre selon la connexion

- **Statut :** accepté le 13/11/2026, décisions prises en autonomie (demande du 13/11/2026 au soir, [`docs/demandes/2026-11-13-public-profil-dali.md`](../demandes/2026-11-13-public-profil-dali.md), lot 1).
- **Exigences :** **EXT-97, EXT-98, EXT-99** ; EXT-11 (planète), EXT-21 (Découvrir), EXT-87 (peu de texte), EXT-92 (barre, remplacée pour le visiteur).
- **Liens :** site public ([ADR-029](ADR-029-site-public.md)) ; récit de la salle ([ADR-015](ADR-015-page-accueil-signature.md)) ; connexion ([ADR-070](ADR-070-connexion-page-fixe-et-fournisseurs.md)).

## D1 — L'inventaire des liens

| Lien (barre ou pied de page) | Page | Rôle unique |
|---|---|---|
| Marchés · Tous les marchés · Actions, Devises, Matières premières, Obligations, Indices · Bourse de Tunis | `/markets` (`?classe=…`, `?place=BVMT`) | le catalogue public ; les filtres arrivés par l'adresse sont visibles en pastilles, retirables, l'adresse reste partageable |
| Découvrir · Découvrir Floorlight | `/discover` | ce qu'est le site et ce qu'on y fait, en visuels |
| Comment fonctionne une salle de marché | `/discover/trading-floor` | le récit d'une vraie salle |
| Apprendre | `/learn` (+ `/learn/lecon-exemple`) | l'entrée publique de l'Académie |
| Sources · Sources et méthodologie | `/sources` | les sources officielles et la nature des valeurs |
| À propos | `/about` | le projet, les personnes, l'école, les technologies |
| Tableau de bord, Trader, Portefeuilles, Stratégies, Mes analyses | écrans du simulateur | pour un visiteur, la connexion d'abord (D5) |
| Design system | — | retiré du pied de page (D4) |

## D2 — Ce qui a changé de page (aucun doublon)

| Sujet | Avant | Maintenant |
|---|---|---|
| Badges et natures d'un chiffre | Découvrir (5 phrases) et Sources | Sources ; Découvrir garde quatre badges et un lien |
| Sécurité | Découvrir (7 phrases) | trois faits dans « Les technologies » d'À propos, quatre faits courts sur Découvrir (EXT-21 l'y exige) |
| FAQ | Découvrir et accueil, cinq questions communes | l'accueil garde les siennes ; Découvrir ne garde que les trois absentes de l'accueil (EXT-21) |
| Pour qui | Découvrir et À propos | Découvrir |
| Sources officielles | Sources et À propos | Sources |
| Chapitres sur les modules (IA, banques, apprentissage, prix) | « Visiter la salle » | Découvrir (« Ce que l'on fait dans la salle ») ; retirés du récit |
| Sous le capot (architecture, pouls, contrôles) | « Visiter la salle » | « Les technologies » d'À propos |
| Licences des bibliothèques | Sources et « Sous le capot » | Sources |

La planète des marchés reste sur Découvrir : aucune autre page publique ne la montre, et EXT-11 l'y exige.

## D3 — Le récit de la salle de marché

Titre « La salle de marché », quatre chapitres : **trois bureaux** (schéma front, middle, back office, leur rôle et leurs équipes), **les métiers** (six photographies d'archive : vendeur, trader, analyste, gestionnaire des risques, contrôleur des résultats, opérations), **la vie d'un ordre** (six étapes, chacune avec son bureau, puis la démonstration réelle de l'ordre), **le rôle du risque** (la démonstration de la VaR et du feu). Contenu pédagogique général, étiqueté comme tel ; les deux faits réglementaires sont cités : règlement-livraison à un jour ouvré aux États-Unis depuis le 28/05/2024 ([SEC, communiqué 2023-29](https://www.sec.gov/news/press-release/2023-29)) et à deux jours dans l'Union européenne ([ESMA, CSDR article 5](https://www.esma.europa.eu/publications-and-data/interactive-single-rulebook/csdr-0)). EUR-Lex refusait les requêtes de vérification : la page de l'ESMA, autorité européenne, est citée.

## D4 — Le design system

Retiré du pied de page public : il sert à qui s'intéresse à l'interface (le jury, un développeur), pas au visiteur qui découvre les marchés. La page reste à son adresse, liée depuis « Les technologies » d'À propos.

## D5 — Apprendre et la leçon d'exemple

Une route publique `GET /api/v1/public/academy/sample-lesson` rend **une** leçon complète (la première du premier parcours), en lecture et en cache 5 minutes ; les autres leçons, les quiz et la progression restent réservés (ADR-029 D2, test d'intégration). La page `/learn/lecon-exemple` la montre avec les sections et le schéma de l'Académie, puis l'appel à l'inscription.

Le contrat OpenAPI a été exporté de l'application démarrée en test (même springdoc) : la PR #55 n'étant pas fusionnée, rien ne devait être mis en ligne. L'écart avec le contrat précédent a été vérifié : la seule différence est la nouvelle route.

## D6 — La barre selon la connexion (remplace EXT-92 pour le visiteur)

| État | À droite de la navigation |
|---|---|
| vérification de la session | une place vide, réservée |
| visiteur | « Se connecter » (lien discret, dans le menu sous 768 px) et « Commencer gratuitement » (bouton principal) |
| connecté | « Ouvrir le simulateur » (bouton principal) et l'avatar (initiales), qui ouvre Profil et Se déconnecter |

La place réservée a la largeur du plus large des deux états (200 px sous 768 px, 312 px au-delà), calée à droite : la navigation reste au pixel près à la même position (mesuré à 1 280 et 1 440 px). Les initiales ne prennent que des lettres (« Trader (démo) » → « TD »). Sur Apprendre, le bouton « Commencer gratuitement » de l'en-tête de page est retiré pour un visiteur : la barre et le bas de page le portent déjà.

Les liens « Simulateur » du pied de page mènent un visiteur à `/login?redirection=…` (« Après connexion » sous le titre de la colonne), puis à l'écran demandé.

## D7 — Un logo, un libellé

Chaque bouton de fournisseur porte un seul logo et « Continuer avec … », un par ligne ; sur un écran de 760 px de haut au plus, la rangée de quatre logos reste (le nom est dans le nom du bouton). Pour que l'inscription tienne à 1 440 × 900 sans défilement, ses deux aides secondaires sont réservées aux lecteurs d'écran jusqu'à 900 px de haut (au lieu de 760).

## Conséquences

- Mots visibles : À propos 850 → 343, salle de marché 1 856 → 955 ; Découvrir 1 504 → 1 280 (la planète et ses listes de places, voulues par EXT-11).
- Une route publique de plus dans core-api ; un contenu pédagogique à tenir juste.

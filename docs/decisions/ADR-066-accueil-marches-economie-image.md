# ADR-066 — L'accueil : résumé des marchés, économie, nouvelle image

- **Statut :** accepté le 12/11/2026, décisions prises en autonomie (demande du 12/11/2026, [`docs/demandes/2026-11-12-identite-tableau-de-bord-clarte.md`](../demandes/2026-11-12-identite-tableau-de-bord-clarte.md), lot 3).
- **Exigences :** **EXT-90** ; UI-01, OBJ-03, EXT-86 ; EXT-87 et EXT-88 (critique de l'ensemble public).
- **Liens :** registre de l'accueil ([ADR-063](ADR-063-accueil-scroll-choregraphie.md)) ; cours réservés aux inscrits (ADR-010, ADR-015 D2, ADR-022 D1) ; nature de chaque valeur ([ADR-034](ADR-034-valeurs-de-marche.md)) ; chargement à l'approche (ADR-015 D8) ; rien ne bouge au chargement (ADR-013 D9).

## Contexte

L'accueil scroll-chorégraphié (EXT-86) avait retiré l'ancien résumé des marchés. La demande le rétablit dans le registre Didone, ajoute l'économie, et remplace l'image de « Quatre marchés, une seule salle », une capture du tableau de bord en thème clair qui n'existe plus depuis le lot 1.

## D1 — Aucune route nouvelle

Les routes publiques existaient (`/public/overview/summary`, `/public/overview/movers`, `/public/macro-indicators`, `/public/economic-calendar`) ; la logique de l'ancien résumé (format des valeurs, nature de chaque chiffre, hooks visiteur et inscrit) est reprise de l'historique, réduite à ce qui sert. Une personne connectée lit les routes complètes : elle voit tous les cours.

## D2 — « Résumé des marchés »

- Un indice chiffré a sa carte : valeur, variation du jour, mini-courbe de la séance, nature (badge) et jour du chiffre.
- Les indices qu'un fournisseur réserve aux inscrits sont **nommés ensemble** dans la place qui reste sur la rangée, avec un seul lien « visible après connexion » : neuf cartes vides faisaient un mur de blanc. Aucun chiffre n'est donné.
- Quatre listes : plus fortes hausses, plus fortes baisses, matières premières et devises, taux à 10 ans (source officielle liée, jour). Un classement fait d'obligations seulement le dit dans son titre (« … des obligations ») : c'est le cas d'un visiteur, qui ne voit bouger que les obligations calculées sur les courbes officielles. Le nombre d'instruments classés et de ceux visibles après connexion est écrit sous les listes.

## D3 — « Économie »

- Six zones (États-Unis, zone euro et Tunisie d'abord, puis Royaume-Uni, Japon, Suisse), quatre chiffres chacune : inflation annuelle, taux directeur, chômage, croissance annuelle ; chaque chiffre avec sa période et le sigle lié de sa source.
- Le taux directeur de la BCT, réservé aux inscrits par sa source, affiche « visible après connexion » pour un visiteur, jamais un tiret qui le dirait non publié ; un chiffre réellement absent affiche « non publié ».
- Les six prochaines publications officielles, puis la liste des sources (chiffres et calendriers) avec leur date de relevé.

## D4 — Chargées à l'approche

Les deux bandes lisent leurs données un écran avant d'apparaître (`useChapterVisibility`, ADR-015 D8). Leur hauteur dépend des données (nombre d'indices chiffrés selon la session, noms sur une ou deux lignes) : réserver une hauteur exacte d'avance est impossible. Lues à l'approche, elles grandissent hors de la vue, rien ne bouge au premier affichage (vérifié par `e2e/home.spec.ts`, réseau lent), et l'accueil fait quatre requêtes de moins au chargement.

## D5 — L'image de « Quatre marchés »

Trois candidates, montrées en place à 1 440 et 390 px (`docs/captures/design/lot-3/candidates/`) ; choix de la critique indépendante :

| Candidate | Verdict de la critique |
|---|---|
| **B — parquet du New York Stock Exchange, 26/09/1963, Thomas J. O'Halloran** (domaine public, Bibliothèque du Congrès) | **choisie** : seule dans le registre noir et blanc de l'accueil, un geste lisible (le bras levé qui tient l'ordre), claire à 390 px |
| A — capture du nouveau tableau de bord sombre | des gains en vert sans nature, illisibles à 390 px, périmée à la prochaine refonte |
| C — parquet du NYSE en couleur, Carol M. Highsmith | casse le registre, bannières de marque très présentes |

L'étiquette dit ce qu'est l'image (« New York, 1963 · T. J. O'Halloran ») ; le crédit complet est dans Sources. Sur téléphone, l'image passe en pleine largeur, recadrée en paysage, pour que l'étage tienne dans un écran. Le profil couleur en niveaux de gris du JPEG d'origine est retiré avant l'encodage AVIF (Chromium refusait de le décoder) ; le parcours de l'accueil vérifie que la photo est décodée.

Les anciennes captures du tableau de bord (`public/media/accueil/tableau-de-bord-*`) ne sont plus affichées ; elles restent dans le dépôt jusqu'à l'accord de l'utilisateur pour les supprimer (règle d'or 10).

## D6 — Corrections de l'ensemble public (critique indépendante)

- Un seul bord pour toute la partie publique : `public-frame` (`--d-edge`, 1 500 px au plus) pour la barre, chaque page et le pied de page. Le logo et le titre partent de 86 px à 1 440 et de 23 px à 390 sur les huit pages publiques, au lieu de 32, 86 ou 168 px.
- « Commencer gratuitement » dans le style principal partout (il était gris encadré sur les Marchés).
- « visible après connexion » partout pour un cours réservé (au lieu de « Réservé aux inscrits » et « Cours réservés aux inscrits »).
- Variations des bandes dans la police de la page, comme la valeur à côté d'elles.
- Le nom « Bund 3, % 2056 » révélé par le résumé : un coupon entier gardait une virgule orpheline dans le constructeur du catalogue ; corrigé, et quatre obligations renommées par la migration 0053 de market-engine.

**Non retenus ce soir, dits à l'utilisateur :** le bouton doré de l'ouverture de l'accueil (voulu par ADR-063, « le seul bouton dans l'accent de la page ») ; le bouton « Continuer avec Fournisseur de test » des pages de connexion (fournisseur de démonstration de la plateforme, à renommer ou masquer hors développement, décision de configuration) ; les ⓘ seuls sur leur ligne quand un titre passe à la ligne ; l'alignement des « ? » de « Ce que vous trouvez ici » ; le bandeau en capitales du bas de l'accueil.

## Conséquences

- Un visiteur voit, en descendant l'accueil, l'état du jour et les chiffres officiels, chacun avec sa nature, sa date et sa source.
- Deux nouvelles bandes à maintenir ; leurs données sont celles des routes publiques existantes.

# ADR-045 — Portefeuilles d'exemple créés par `task seed`

- **Statut :** accepté le 08/11/2026 (lot 5, décisions prises en autonomie, à relire par l'utilisateur).
- **Exigences :** EXT-28, EXT-29.
- **Documents liés :** [ADR-005](ADR-005-securite-identite-audit.md) §7 (routes de développement), [ADR-017](ADR-017-clients-de-demonstration.md) (clients de démonstration).

## Contexte

Trader, Portefeuilles et Historique doivent être remplis dès l'ouverture pour chaque compte de `task seed`, administrateur compris, avec des données étiquetées « Exemple ». Le badge doit dire la vérité : seules les données créées par la plateforme le portent, jamais celles de l'utilisateur.

## D1 — Un type de portefeuille, pas un nom

Un portefeuille d'exemple est un type à part, `EXAMPLE`, à côté de `PERSONAL` et `COMPETITION`. Le badge « Exemple » (glossaire `example-data`) suit le type, même si le portefeuille est renommé. Il se trade et se réinitialise comme un portefeuille personnel, et ne compte pas dans la limite de dix portefeuilles personnels. Un seul par compte (index unique partiel).

**Écarté :** reconnaître l'exemple à son nom (un utilisateur peut nommer un portefeuille « exemple ») ; une colonne booléenne en plus du type (deux vérités à tenir d'accord).

## D2 — Ouvert par une route de développement, rempli par l'API publique

L'ouverture passe par `POST /internal/v1/example-portfolios`, qui n'existe qu'en développement et n'est jamais routée par le gateway, comme la création des comptes de démonstration. Le journal d'audit l'inscrit sans acteur, avec l'origine « task seed » : ce n'est pas l'utilisateur qui l'a ouvert. Les ordres passent ensuite par l'API publique, au nom du titulaire : modèle d'exécution, limites de risque et journal s'appliquent comme pour lui.

Contenu : cinq positions ouvertes (action américaine, action européenne, devise, or, obligation), un aller-retour fermé (KO), une position vendue de moitié (XOM), un achat limite 10 % sous le cours et une vente stop 15 % sous le cours, qui restent en attente. Les prix sont ceux du fil au moment du `task seed`.

## D3 — Les comptes concernés

Ceux qui ont Trader et Portefeuilles : administrateur, trader, débutant et les trois concurrents du concours. L'analyste et le formateur n'ont pas ces écrans (pas de permission `order:place`) ; leurs pages sont traitées par l'inventaire des pages vides (EXT-29).

## Conséquences

- Relancer `task seed` ne recrée rien : l'ouverture rend l'exemple existant, et un exemple déjà rempli n'est pas rempli à nouveau.
- Un exemple réinitialisé par son titulaire garde son badge : c'est toujours le portefeuille ouvert par la plateforme.

## D4 — Les autres pages vides (EXT-29)

L'inventaire `docs/inventaires/pages-vides.md` liste chaque page vide par rôle ; `task seed` les remplit par l'API publique, au nom de chaque compte (backtest, stratégie en direct, partie de scénario, deux leçons, entraînement de l'agent, produit actuariel). Ce qui a un nom porte « Exemple — … ». Ce qui n'en a pas appartient à un compte de `task seed` : `/me` le dit (`isExampleAccount`), et le menu du compte affiche le badge « Exemple » avec une phrase d'explication.

**Écarté :** une colonne « exemple » dans chaque table des trois services (sept tables, trois migrations, pour une information que le compte porte déjà).

## D5 — Mes analyses sur une liste (EXT-30)

La liste « Toutes » réunit, dans le navigateur, les résultats que chaque service renvoie déjà et les calculs qui n'ont pas abouti (`GET /jobs`, nouveau dans les trois services). **Écarté :** une route d'agrégation dans core-api, qui aurait appelé les trois services à chaque affichage et doublé les contrats.

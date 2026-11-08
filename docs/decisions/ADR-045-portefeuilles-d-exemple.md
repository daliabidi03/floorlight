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

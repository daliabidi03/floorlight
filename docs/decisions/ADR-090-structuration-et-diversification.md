# ADR-090 — Diversification et structuration : mesurer, encadrer, inspirer, jamais à la place du trader

- **Statut :** accepté le 17/11/2026, décisions prises en autonomie (mission [`docs/demandes/2026-11-17-produit-reel.md`](../demandes/2026-11-17-produit-reel.md), lot C).
- **Exigences :** EXT-143 à EXT-146.
- **Prolonge :** ADR-012 D21 (limites à deux seuils), ADR-024 (laboratoire des options), ADR-086 (les rôles).
- **Formules :** F-RSK-14 à F-RSK-16, F-OPT-05 et F-OPT-06 (`docs/formules.md`).

## D1 — La diversification se calcule dans market-engine, une seule fois (EXT-143)

Market-engine connaît déjà les historiques et les corrélations du rapport de risque (ADR-012). Il y ajoute :

- la répartition par instrument, classe, secteur, zone géographique et devise ;
- le ratio de diversification de Choueifaty (F-RSK-15) ;
- les trois paires les plus corrélées (F-RSK-16).

Le nombre effectif de lignes (1 / HHI, F-RSK-14) existait déjà. Core-api relaie, le portefeuille affiche une carte « Diversification » : les chiffres d'abord, l'explication derrière « ? ».

**Zone géographique.** Elle vient du pays de la place de cotation (`geographic_zones.py`), une table écrite et testée. Ce n'est pas le pays du siège : une action cotée à New York compte pour l'Amérique du Nord. C'est la règle des fournisseurs d'indices pour la cotation ; elle est dite dans la bulle.

## D2 — Les règles avant l'ordre : deux types de plus, mêmes seuils (EXT-144)

| Option | Pour | Contre |
|---|---|---|
| **Deux nouveaux types de limite, `MAX_SECTOR_WEIGHT` et `MAX_ZONE_WEIGHT` (retenue)** | le feu de risque, l'écran des limites et l'audit les lisent comme les autres ; un seul message | une migration (V92) |
| Un contrôle à part, hors des limites | aucune migration | deux chemins pour la même question, deux messages différents |

Défauts de la plateforme : un avertissement au-delà de 40 % pour un secteur et de 70 % pour une zone. Pas de blocage par défaut : un débutant qui n'achète que des actions américaines n'est pas en faute, il est prévenu. Une politique adoptée peut ajouter un blocage (D4).

## D3 — Le module « Structuration » dans core-api (EXT-145)

**Nom et périmètre.** « Structuration » regroupe ce que l'analyste conçoit pour les autres :

1. des portefeuilles modèles ;
2. des politiques de diversification ;
3. deux produits structurés simples.

Le module ne détient ni argent ni position.

| Option | Pour | Contre |
|---|---|---|
| **Un module Spring Modulith `structuring` dans core-api (retenue)** | il possède ses tables (V93) ; il passe par deux API publiques du module Risque (`ModelRisk`, `PolicyAdoption`) ; ses frontières sont vérifiées par `ModularityTests` | un module de plus |
| Ajouter les modèles au module Portefeuille | aucun module | un modèle n'a ni liquidités ni ordres ; il brouillerait les règles d'argent (ADR-002 D6) |
| Un nouveau service Python | proche de market-engine | rôles, audit chaîné et publication sont dans core-api : il faudrait tout refaire |

**Les portefeuilles modèles.** Ils se mesurent sur un nominal de 100 000 de leur devise. Chaque part devient une position (part × nominal) au dernier cours, converti au taux du moment. Market-engine rend le même rapport que pour un vrai portefeuille : volatilité, VaR 95 % à 1 jour, perte maximale, lignes effectives, ratio de diversification, répartitions. La comparaison met les modèles côte à côte, mêmes mesures.

**Les produits structurés.** Ils sont valorisés dans market-engine par Black-Scholes (F-OPT-05, F-OPT-06) :

- capital garanti : obligation zéro-coupon et calls ;
- reverse convertible : prêt et put vendu.

Ils reprennent les données du laboratoire des options : dernier cours, volatilité historique d'un an, taux directeur publié, chacun avec sa source. La décomposition est affichée pas à pas. Aucun produit n'est vendu ni détenu : c'est un calcul.

## D4 — Qui fait quoi : trois permissions (EXT-145, EXT-146)

| Permission (V93) | Rôles | Ce qu'elle ouvre |
|---|---|---|
| `structuring:manage` | ANALYST, ADMIN | construire et publier des modèles, proposer des politiques, valoriser un produit structuré |
| `structuring:read` | les quatre rôles | lire les modèles publiés et les politiques validées |
| `diversification_policy:approve` | ADMIN | valider ou refuser une politique proposée |

**Ce que les règles garantissent :**

- **Propriété.** Seul l'auteur publie ou retire son modèle. Le modèle non publié d'un autre répond 404, jamais 403 : aucune fuite d'existence (IDOR).
- **Validation.** Une politique n'est visible des traders qu'une fois validée. Elle n'est examinée qu'une fois.
- **Cibles vérifiées dès la proposition.** Mêmes contrôles qu'un changement de limites (`PolicyAdoption.problemOf`) : secteur, zone, classe connus, instrument négociable. Une politique validée ne peut donc pas échouer à l'adoption pour une cible inconnue. Le formulaire propose les secteurs, zones et classes en liste, avec leur nom.
- **Adoption.** Elle demande `structuring:read` **et** `portfolio:manage`. Elle passe par `RiskLimitService.replace`, le chemin d'un changement de limites : propriété du portefeuille, règles contrôlées, audit `RISK_LIMITS_CHANGED`. Elle **remplace** les limites du portefeuille et ne passe **aucun ordre** (test : le nombre d'ordres ne bouge pas).
- **Audit.** Chaque geste est audité dans le journal chaîné, module Risque : `MODEL_PORTFOLIO_CREATED`, `_PUBLISHED`, `_UNPUBLISHED`, `DIVERSIFICATION_POLICY_PROPOSED`, `_REVIEWED`, `_ADOPTED`.
- **Le formateur lit sans construire.** Il peut se servir des modèles publiés en classe.

## Conséquences

- 32 permissions au catalogue (29 avant).
- Le menu de chaque rôle gagne « Structuration » (groupe Laboratoire) : tests de rôles, `navigation-roles.test.ts`, `e2e/roles.spec.ts`.
- `clean_test_data.sql` retire les modèles et politiques que les parcours laissent sur les comptes de démonstration.

## Reste à faire, avec la raison

| Point | Raison |
|---|---|
| Rééquilibrer un portefeuille vers un modèle en un geste | Ce serait proposer des ordres : la demande l'exclut (« jamais d'ordre passé à sa place »). Le trader lit le modèle et passe ses ordres lui-même. |
| Barrières, autocall, produits sur panier | Ils demandent une simulation de Monte-Carlo et des corrélations implicites qu'aucune source gratuite ne publie : hors du périmètre honnête d'un produit « simple ». |
| Risque de défaut de l'émetteur dans le capital garanti | Il faudrait un spread de crédit par émetteur, sans source gratuite fiable ; l'hypothèse est écrite dans F-OPT-05. |

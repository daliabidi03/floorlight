# ADR-034 — Valeurs de marché : quatre catégories, aucune valeur sans origine

- **Statut :** accepté le 05/11/2026 (règle demandée par l'utilisateur, décisions d'application en autonomie).
- **Exigences concernées :** CLAUDE.md règles d'or 6 et 19, CTX-03, ANA-02, EXT-06.
- **Liens :** `docs/02-design-et-ux.md` §14 ; journal de bord, entrée du 05/11/2026 (tableau de l'audit) ; ADR-010, ADR-014, ADR-029.

## Contexte

L'utilisateur veut qu'aucune valeur de marché ne soit inventée, estimée en silence ou approximée, et que chaque valeur dise sa catégorie : officielle, cotation différée, calculée ou simulée. L'étiquetage existait déjà (badges, `SourceHint`, `quoteFreshness`), mais il n'avait jamais été audité dans son ensemble.

## D1 — Les badges existants rangés dans les quatre catégories

| Catégorie | Badges (`DataKind`) |
|---|---|
| Officielle | `official`, `reported` |
| Cotation différée | `real-delayed`, `historical` |
| Calculée | `computed` |
| Simulée | `simulated`, `synthetic`, `replay`, `demo` |

Les libellés ne changent pas : « Réel différé » reste le nom du mode (CLAUDE.md §5), « Synthétique » reste le mot de la règle d'or 6. Un rejeu montre des prix passés réels, mais à un instant fictif : il est rangé avec les valeurs simulées, sous son propre badge.

## D2 — Le cours de la BCT est officiel

| Option | Pour | Contre |
|---|---|---|
| **Calculer le badge à partir de la source et du fournisseur (retenue)** | aucune migration, aucun changement pour `core-api` ; une seule fonction, `quoteDataKind` | le fournisseur doit être passé aux composants |
| Ajouter une valeur à `DataSource` | le type porte tout | touche le fil des prix, Redis, `core-api` et les exécutions pour un seul libellé |

## D3 — Un écart de crédit vient d'une donnée officielle

Le prix calculé de 15 obligations de la zone euro ajoute un écart de crédit à la courbe AAA de la BCE. Treize écarts venaient des statistiques de convergence de la BCE (taux à 10 ans du pays moins celui de l'Allemagne). **L'OAT-2036 et le BTP-2036 gardaient un réglage manuel du début du projet, sans source :** 75 points de base pour l'OAT, contre 97 pour les autres OAT.

La migration 0038 leur donne l'écart de leur État, et la source passe en français. `task data:import` recalcule leur historique. Un test d'intégration refuse désormais tout écart sans source.

**Remplace** la phrase d'ADR-014 sur l'écart « fixe et estimé » de l'OAT et du BTP.

## D4 — La méthode du calcul est dite

La fiche d'une obligation donne désormais la courbe, sa date, le relevé, l'écart, sa source et la méthode (`CURVE_METHODS`).

**Deux approximations restent, et sont dites à l'écran :**

- les taux du Trésor américain sont des taux au pair, lus comme des taux zéro ;
- le lissage de Nelson-Siegel s'écarte de l'ordre de 10 points de base de la courbe publiée (F-MKT-04).

Elles entrent dans la catégorie « calculée », dont la règle demande de dire la méthode. **Écarté pour l'instant :** recalculer des taux zéro par récurrence depuis les taux au pair. Le gain est réel, mais il demande de refaire les facteurs de toutes les courbes américaines enregistrées, et le lissage resterait. Noté au journal.

## D5 — Un garde automatique

`src/test/market-value-labels.test.ts` refuse tout composant qui affiche `LivePrice` sans `QuoteSourceMark` ni `DataModeBadge`. Deux écrans du tableau de bord et le ticket d'ordre passaient ce contrôle à côté : c'est ainsi qu'une action tunisienne simulée pouvait s'afficher sans marque en mode Réel différé.

## D6 — Le simulé ne se classe pas parmi le réel, et un redémarrage ne repasse pas en simulé

> **Le redémarrage est remplacé par [ADR-053](ADR-053-prix-reels.md) D1 (10/11/2026).** Reprendre `quote:latest:*` ne suffisait pas : après un démarrage en mode Simulé, cette clé contenait un prix simulé, et 229 instruments servis restaient simulés. Le dernier vrai cours vient désormais de `quote:real:*` (jamais écrit pour un prix simulé), sinon de la dernière journée réelle en base.

- **Classements :** en Réel différé, les « plus fortes variations » (`core-api`) et « Ce qui bouge » (`market-engine`) excluent les cours simulés. L'onglet Bourse de Tunis classe ses actions simulées entre elles, sous leur badge.
- **Redémarrage du fil :** Yahoo Finance répond à une question toutes les 2 secondes ; un millier d'instruments demandait jusqu'à 35 minutes pendant lesquelles leurs cours étaient simulés. `RealDelayedFeed` republie maintenant la dernière cotation réelle gardée dans Redis, avec son heure d'origine, sans toucher aux bougies. Une cotation simulée n'est jamais reprise comme réelle.

## Conséquences

- Un écart de crédit futur doit porter sa source, sinon le test d'intégration échoue.
- Les cours de la Bourse de Tunis restent simulés tant qu'aucune autorisation n'est obtenue : la démarche est au journal.

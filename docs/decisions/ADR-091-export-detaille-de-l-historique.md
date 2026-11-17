# ADR-091 — L'export détaillé de l'historique : écrit par le serveur, rien de reconstitué

- **Statut :** accepté le 17/11/2026, décisions prises en autonomie (mission [`docs/demandes/2026-11-17-produit-reel.md`](../demandes/2026-11-17-produit-reel.md), lot D).
- **Exigence :** EXT-147 (prolonge TRD-05).

## D1 — Le serveur écrit le fichier

| Option | Pour | Contre |
|---|---|---|
| **Le serveur (core-api) écrit le CSV (retenue)** | il voit l'ordre, l'exécution, le journal du portefeuille et le catalogue ; un seul format, testé avec des chiffres calculés à la main ; 10 000 lignes sans 10 000 objets JSON | une route de plus |
| Le navigateur assemble le CSV (avant) | rien à ajouter côté serveur | il lui faudrait une dizaine d'appels par ligne (coûts, liquidités après, position après, feu) |

L'ancienne construction dans le navigateur (`history-csv.ts`) est retirée : elle est remplacée, pas doublée.

## D2 — Le contenu

- **36 colonnes**, une ligne par exécution, dans l'ordre et avec les filtres de l'écran. Leur liste, leur définition et leur valeur sont écrites une seule fois (`ExecutionExportService.COLUMNS`). Le dictionnaire en est tiré : il ne peut pas diverger du fichier.
- **Format d'Excel en français :** séparateur « ; », virgule décimale, marque BOM UTF-8, fins de ligne CRLF ; protection contre l'injection de formule (`CsvDocument`).
- **Heure :** dans le fuseau de l'utilisateur (ses préférences), avec une colonne « Fuseau horaire » qui donne aussi le décalage avec UTC ce jour-là (heure d'été comprise).
- **Une ligne « Total » par devise de portefeuille :** on n'additionne jamais deux devises.
- **Le dictionnaire** est un second fichier (bouton « Dictionnaire des colonnes »). Un CSV n'a qu'une feuille ; mêler définitions et données casserait le tri et les filtres d'Excel.

## D3 — Ce que la base ne gardait pas : enregistré désormais, jamais reconstitué (V94)

| Fait | Avant le 17/11/2026 | Depuis |
|---|---|---|
| Nature du cours donné au modèle (simulé, rejeu, réel différé, calculé) | « non enregistré » | `executions.price_source`, au moment de l'exécution |
| Feu de risque au passage de l'ordre | « non enregistré » | `orders.risk_light`, le feu des limites revérifiées au passage (RSK-01) |

Recalculer ces valeurs après coup aurait affiché un feu ou une source qui n'étaient pas ceux du moment : c'est interdit par la règle 19.

Le feu enregistré est celui du contrôle fait au passage de l'ordre. La VaR, le secteur et la zone n'y entrent que lorsqu'une de ces règles peut bloquer : ce sont les seules qui demandent un appel à market-engine. Le dictionnaire le dit. Une protection n'est pas jugée (ADR-012) : sa case reste vide.

## D4 — Qui lit quoi

- Le module « Portefeuilles » publie `TradeSettlements` : mouvement de liquidités, frais convertis, taux et sa nature, liquidités après, résultat réalisé, position après. Il les lit dans **son** journal en ajout seul, pour les seuls portefeuilles du demandeur.
- La position après chaque exécution se calcule depuis la dernière remise à zéro du portefeuille.
- L'ISIN vient du catalogue de market-engine (Wikidata, ADR-016), transmis par l'API interne. Il reste vide quand le catalogue ne le connaît pas.
- L'export ne montre que les exécutions du demandeur (test : un autre compte n'obtient que l'en-tête).

## Conséquences

- `ExecutionExportIntegrationTest` : un achat et une vente calculés à la main (coût de revient 100,60, résultat −2,40, liquidités 8 994 puis 9 394, total −605).
- Parcours réel `e2e/history.spec.ts` mis à jour : nom du fichier, 36 colonnes, ligne de totaux.

# ADR-096 — Design system « Terminal institutionnel », limité à l'application connectée

- **Statut :** accepté le 20/11/2026, décisions prises en autonomie (demande [`docs/demandes/2026-11-20-terminal-institutionnel.md`](../demandes/2026-11-20-terminal-institutionnel.md), parties B et C).
- **Exigences :** EXT-191 à EXT-200.
- **Prolonge :** ADR-064 (deux espaces, deux thèmes fixes), ADR-054 et ADR-063 (polices auto-hébergées), ADR-065 (coque de l'application).

## D1 — Où vivent les nouveaux tokens

**Contexte.** La demande veut une direction « terminal financier institutionnel » pour l'application connectée, et des pages publiques identiques au pixel près. Les tokens actuels sont posés sur `:root` et `[data-theme]`.

**Options.** (a) Remplacer les valeurs sur `:root` ; (b) les poser sous `html[data-space="app"]` ; (c) les poser sous un attribut propre à la coque, `[data-shell="terminal"]`.

**Choix : (c).** `AppShell` pose `data-shell="terminal"` sur son élément racine et sur `<body>` tant qu'il est monté (les fenêtres et bulles rendues dans un portail, hors de la coque, gardent ainsi les mêmes tokens), et le retire en partant. Les pages publiques ne montent jamais `AppShell` : aucune de leurs règles ne change. Aucun token n'est posé sur `:root` ni dans un style global partagé.

## D2 — Les valeurs, après vérification du contraste

| Rôle | Départ demandé | Valeur retenue | Contraste minimal (sur la surface élevée #142033) |
|---|---|---|---|
| Fond principal | #080D16 | #080D16 | — |
| Barre latérale | #0D1522 | #0D1522 | — |
| Surface | #101927 | #101927 | — |
| Surface élevée | #142033 | #142033 | — |
| Bordure | #253449 | #253449 | décorative |
| Texte principal | #F5F7FA | #F5F7FA | 15,24:1 |
| Texte secondaire | #A5B1C2 | #A5B1C2 | 7,53:1 |
| Texte atténué | #718096 | **#7B899E** | 4,61:1 (4,07:1 au départ) |
| Positif | #00C98B | #00C98B | 7,58:1 |
| Négatif | #F04458 | **#F14B5E** | 4,60:1 (4,42:1 au départ) |
| Alerte | #F5A623 | #F5A623 | 8,07:1 |
| Info / interactif | #4C8DFF | #4C8DFF | 5,11:1 |
| IA | #9270E8 | **#9574E9** | 4,64:1 (4,44:1 au départ) |

Chaque teinte corrigée garde sa teinte et sa saturation ; seule la luminosité monte, du plus petit pas qui passe 4,5:1 sur les quatre fonds. Le test des tokens refait ces calculs.

**Le texte coloré a ses propres teintes (correction du 20/11/2026, vue par la série réelle).** Écrit sur un fond teinté de sa propre couleur (une case rouge de la carte, une pastille), le rouge `#F14B5E` ne donnait que 4,27:1 sur `#32202F`. Les tokens `--*-text` prennent des teintes plus claires, vérifiées sur les quatre fonds et sur ces fonds teintés de 10 à 25 % : perte `#F57A88`, info et liens `#75A7FF`, IA `#B097EF` ; le vert et l'orange passaient déjà. Les teintes de départ restent celles des marques, bordures et graphiques.

L'application n'a pas de thème clair (EXT-88) : il n'y a pas de variante claire à conserver.

## D3 — Polices

Inter pour l'interface, JetBrains Mono pour les prix, pourcentages, quantités, horodatages et symboles, chiffres tabulaires. Fichiers variables de Fontsource 5.2.8, copiés dans `public/fonts` avec leur licence SIL OFL 1.1, comme les polices actuelles (ADR-063 D3) : aucune dépendance npm ajoutée. Seuls les jeux « latin » et « latin étendu » sont déclarés. La partie publique garde Bodoni Moda et Atkinson Hyperlegible.

## D4 — La grammaire visuelle : réutiliser avant de créer (EXT-193)

| Composant demandé | Ce qui le joue | Nouveau ? |
|---|---|---|
| `KpiTile` | `KpiCard` (icône, titre court, valeur, une ligne de contexte) | non |
| `Panel` | `Card` (titre, action, contenu) | non |
| `DataTable` | `DataTable` (tri, filtre, pagination, export CSV, cartes sur téléphone) | non |
| `ChartFrame` | `ChartCard` (graphique et résumé accessible) | non |
| `PriceChange` | `ChangeValue` (▲ ▼ et signe, jamais la couleur seule) | non |
| `EmptyState`, `ErrorState`, `Skeleton`, `InfoTip` | `EmptyState`, `ErrorState`, `Skeleton`, `InfoBubble` | non |
| `StatusPill` | une pastille : icône, mot, teinte | **oui** |
| `RiskBadge` | `StatusPill` avec un niveau de risque en toutes lettres | **oui** |
| `SourceTag` | « Publié », « Calculé », « Estimé », « Simulation », et la source en lien | **oui** ; le panneau des banques l'utilise |

Créer un second `KpiTile` à côté de `KpiCard` aurait donné deux façons de faire la même case : les noms de la demande sont donc tenus par les composants existants, que les tokens restylent.

Rayon de 8 px partout dans la coque (`--radius-field`, `--radius-card`, `--radius-dialog`) ; les boutons gardent leur forme de pilule.

## D5 — La coque (EXT-195 à EXT-197)

- **Barre latérale** : déjà repliable, mémorisée par le magasin des préférences (stockage protégé), libellés en infobulle une fois repliée, et filtrée par permission (`visibleNavigation`) ; les groupes vides disparaissent. Les six sections prennent les noms demandés : Salle de marché, Mon capital, Intelligence Lab, Formation, Risk & Quant Lab, Administration. Les libellés des liens ne changent pas (« Historique » garde son titre « Historique des transactions ») : des parcours et le corpus de Dali les citent.
- **En-tête** : la recherche passe de la barre latérale à l'en-tête et couvre actifs, places, pages permises, banques et crises ; banques et crises ne sont lues qu'à l'ouverture (ADR-094). Sur un téléphone, elle reste dans le dock : une seule instance écoute ⌘K. Le statut du marché reste celui de l'horloge de séance, calculé sur les places réelles ; l'heure porte son fuseau ; le rôle paraît en badge à côté du nom. L'application n'a pas de sélecteur de thème (EXT-88).
- **Espace principal** : `PageHeader` garde titre, sous-titre d'une ligne, retour et actions à droite ; états de chargement, vide et erreur déjà communs (`Skeleton`, `EmptyState`, `ErrorState`).

## D6 — Preuve que le public ne change pas (EXT-198)

`e2e/public-pixels.spec.ts` compare l'accueil et la connexion, à 1 440 et 390 px, à des références prises sur `main` 71b54280 avant tout changement : interface seule, API simulée, horloge figée, animations coupées, 20 pixels d'écart au plus.

## Conséquences

- Les couleurs et polices de l'application changent d'un coup ; les composants ne changent pas de structure.
- Les tests qui lisaient un libellé changé (recherche) sont adaptés et listés dans le rapport.

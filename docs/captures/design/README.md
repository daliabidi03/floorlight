# Captures du design — avant et après chaque refonte visuelle (feuille de route, étapes 2, B et C)

Prises par le parcours `apps/web/e2e/design-captures.spec.ts`, lancé à la demande sur la plateforme démarrée, places ouvertes 24 h/24 (`MARKET_SESSION_HOURS=ignored`, comme en CI) :

```
DESIGN_CAPTURES=avant task test:e2e:stack -- e2e/design-captures.spec.ts
```

Chaque écran clé, en thème sombre et en thème clair, à 1 280 × 800 px (JPEG, qualité 80), animations figées. Un client neuf ouvre un portefeuille de 100 000 USD et achète 40 Coca-Cola, 50 obligations du Trésor 2031, 2 onces d'or et 5 000 EUR/USD : les écrans montrent de vraies données. Les écrans d'administration sont pris avec le compte de démonstration administrateur.

| Dossier | Date | État |
|---|---|---|
| `avant/` | 29/10/2026 | fin de l'étape 1, avant le système de mouvement et la refonte du tableau de bord |
| `apres/` | 29/10/2026 | fin de l'étape 2 : système de mouvement, planète des marchés, tableau de bord vitrine, touche « finance », chargement sans décalage |
| `avant-etape-bc/` | 29/10/2026 | fin de l'étape 3 (données officielles), avant la page d'accueil signature (B, ADR-015) et la revue d'homogénéité (C) |
| `apres-etape-bc/` | 29/10/2026 | page d'accueil signature (B) ; séance en deux nombres, une seule largeur, un seul en-tête, une seule flèche de variation (C) |

Les prix sont ceux de la plateforme au moment de la capture (Réel différé, ou simulés et signalés comme tels) : ce ne sont pas des données de référence.

Dans `apres-etape-bc/`, en plus des écrans :
- `accueil-parcours.webm` (vidéo) et `accueil-parcours.gif` : la page d'accueil parcourue, chapitre par chapitre (ordre passé, curseurs du risque, pouls) ;
- `marches-en-direct-clair.jpg` et `marches-en-direct-plein-ecran-clair.jpg` : « Que se passe-t-il sur les marchés ? » sur le tableau de bord de l'administrateur, puis en plein écran ;
- `lighthouse-mobile.html` et `lighthouse-bureau.html` : rapports Lighthouse 13.5.0 de la page d'accueil.

Dans `apres-polices/` (30/10/2026, ADR-013 D9 révisé) : `lighthouse-mobile.html` et `lighthouse-bureau.html`, rapports de la page d'accueil après la réduction des polices préchargées (quatre faces du premier écran, les autres en `font-display: optional`), pris sous forte charge de la machine (charge moyenne 56) : mobile 92, bureau 100, accessibilité et bonnes pratiques 100, décalage 0. La comparaison avant/après, mesurée en alternance, est dans l'ADR-013 D9.

## Refonte visuelle 2 (ADR-022) — `refonte-2/`

| Dossier | Date | État |
|---|---|---|
| `refonte-2/avant/` | 31/10/2026 | avant la refonte 2 : ancienne page d'accueil, tableau de bord opaque, écrans d'administration d'avant |
| `refonte-2/apres/` | 02/11/2026 | fin de la refonte 2 : accueil portail, tableau de bord « verre », écran Marchés, écrans d'administration et paramètres de simulation (ADR-022 D1 à D11) |

```
DESIGN_CAPTURES=refonte-2/apres DESIGN_GIF=1 task test:e2e:stack -- e2e/design-captures.spec.ts
task lighthouse
```

Dans `refonte-2/apres/`, en plus des écrans :
- `accueil.gif` : la page d'accueil parcourue de haut en bas ; `tableau-de-bord.gif` : le tableau de bord d'un client, prix en direct. Images prises par Playwright, assemblées par Pillow (`gif_from_frames.py`, 960 px de large, 0,7 s par image) ;
- `lighthouse-accueil-mobile.report.html` (et `.json`) : Lighthouse 13.5.0, page d'accueil sur téléphone, passage médian sur trois (`lighthouse.mjs`) : **performance 91** (passages 89, 91, 91), **accessibilité 100**, **décalage de mise en page 0** (cibles : 90, 95, aucun décalage).

### Vérification de B2 et B3 — `refonte-2/b2-b3/` (03/11/2026)

Preuves de la vérification demandée avant la suite de la Phase 6, prises sur la plateforme démarrée (mouvement réduit, cours chargés) ; le comportement lui-même est prouvé par les parcours réels cités.

| Capture | Ce qu'elle montre | Parcours réel qui le prouve |
|---|---|---|
| `b2-accueil-sans-recherche.jpg` | l'accueil, sans « Rechercher un actif » (la recherche reste dans l'application, `Ctrl+K`) | `home.spec.ts` |
| `b2-decouvrir.jpg` | `/discover`, atteinte par le lien « Découvrir » de l'en-tête : la vraie page de contenu | `public-links.spec.ts` |
| `b2-pied-de-page.jpg` | le pied de page : 16 liens internes, chacun vers sa page | `public-links.spec.ts` (46 liens, sans puis avec session) |
| `b2-a-propos.jpg` | « À propos » réécrite, rien d'inventé (texte « Pour qui ? » remis à jour le 03/11/2026) | `AboutPage.test.tsx`, `supervision.spec.ts` (version) |
| `b3-marches-fenetre-filtres.jpg` | Marchés : bouton « Filtres » et sa fenêtre, résultats annoncés | `markets.spec.ts` |
| `b3-actualites-recherche-instrument.jpg` | actualités : fenêtre « Filtrer les actualités », instruments cherchés en tapant | `markets.spec.ts` |
| `b3-backtest-compact.jpg` | formulaire de backtest compact : préréglages, sections numérotées, « Lancer » toujours visible | `strategies.spec.ts` |
| `b3-donnees-de-marche-instruments.jpg`, `b3-donnees-de-marche-flux.jpg` | Données de marché et actualités : recherche, état et « Filtres » sur une barre | `market-data.spec.ts` |

## Série du 14/11/2026 (EXT-107 à EXT-120) : `serie-107/`

- `avant/` et `apres/` : les 30 mêmes écrans à 1 440, 768 et 390 px, en WebP (qualité 80). `avant/` sur la plateforme réelle avant la série (14/11) ; `apres/` après sa mise en ligne (15/11). Pris par `design-captures.spec.ts` (`DESIGN_CAPTURES`, `DESIGN_WIDTHS=1440,768,390`). Les fichiers bruts restent hors du dépôt.
- `lighthouse/` : mesures sur téléphone d'une page connectée (`task lighthouse:session -- <page>`). Tableau de bord 96, leçon 91 (médianes de trois passages). Rapports JSON seulement ; la page HTML se reconstruit à partir d'eux.

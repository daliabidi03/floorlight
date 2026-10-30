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

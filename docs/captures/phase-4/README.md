# Captures de la Phase 4

Preuves visuelles, prises sur la plateforme démarrée (`task up`, `task seed`), en HTTPS (https://localhost:5443), 1 440 px de large.

## Étape A — interface simplifiée et toujours guidée (28/10/2026)

| Fichier | Ce qu'elle montre |
|---|---|
| `etape-a-marches-clair.png` | écran Marchés en thème clair : bouton de thème (lune) dans la barre du haut, plus de panneau de préférences ; bulle « C'est quoi ? » sur chaque en-tête du tableau et sur le mode des données ; gains et pertes avec flèche et signe (NFR-04, EXT-08) |
| `etape-a-marches-sombre.png` | le même écran en thème sombre (bouton soleil) |
| `etape-a-bulle-glossaire.png` | bulle « Dernier cours » ouverte : définition et exemple chiffré lus dans le glossaire central de core-api (`GET /api/v1/glossary`) |
| `etape-a-fiche-obligation.png` | fiche d'une obligation : classe d'actifs, place, état de séance, cotation, caractéristiques, horaires et analyse fondamentale, chaque terme avec sa bulle ; bulle « Coupon » ouverte |
| `etape-a-profil.png` | page Profil : il ne reste que la devise de référence (avec sa bulle) et le fuseau horaire ; ni thème, ni mode, ni palette |
| `etape-a-parametres-simulation.png` | Paramètres de simulation (administrateur) : bulle « Mode des données » ouverte |

La console du navigateur est restée vide pendant ces captures (aucune erreur, aucun avertissement).

## Étape B1 — catalogue élargi, indices et calendriers des places (28/10/2026)

Prises par le parcours réel `e2e/markets.spec.ts` (« un trader suit les indices, les places d'Asie et les calendriers des places »), à 12:44 UTC, en mode Simulé.

| Fichier | Ce qu'elle montre |
|---|---|
| `etape-b1-indices.png` | écran Marchés, onglet « Indices (3) » : S&P 500, Euro Stoxx 50 et TUNINDEX, chacun avec sa place et son état (New York en pré-ouverture, Francfort et Tunis en séance) ; onglets Tous (62), Actions (27), Obligations (8), Matières premières (10), Devises (14) |
| `etape-b1-fiche-tunindex.png` | fiche du TUNINDEX : badge « Non négociable » avec sa bulle, cotation « Simulé », historique « Synthétique », prix de départ cité (clôture du 02/10/2026, Tunisie Valeurs via AllAfrica), horaires d'hiver signalés, jour férié du 17/12/2026 avec la source (Bourse de Tunis) |
| `etape-b1-fiche-tokyo.png` | fiche de Toyota Motor : deux séances par jour à Tokyo (09:00-11:30, 12:30-15:30) et la bulle « Pause de midi » |
| `etape-b1-fiche-usdtnd.png` | fiche USD/TND : la zone du dinar n'est pas suivie, l'écran le dit et n'affiche aucun écart de taux inventé |

La console du navigateur est restée vide pendant ce parcours.

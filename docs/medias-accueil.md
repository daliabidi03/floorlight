# Vidéo de fin (premier écran avant l'ADR-116)

| | |
|---|---|
| Sujet | Port de Hong Kong, de nuit, depuis Kowloon |
| Auteur | Lam Bill |
| Source | https://www.pexels.com/video/hong-kong-city-at-night-7206746/ (publiée le 21/03/2021) |
| Licence | Pexels License, vérifiée le 05/11/2026 sur https://www.pexels.com/license/ : usage gratuit, modification permise, attribution non requise. Crédit affiché par choix |
| Contrôle | Vue de loin : aucune marque lisible, aucune personne identifiable |

## Transformations

À partir du fichier 1 920 × 1 080 :

1. extrait de 34,5 s à 47,5 s, 24 images par seconde ;
2. recadrage 1 560 × 878 depuis (0, 96), pour retirer la rambarde ;
3. réduction du bruit (`hqdn3d`), saturation 0,92, contraste 1,04 ;
4. boucle : le dernier 1,2 s se fond dans le premier (`xfade`) ;
5. VP9 (CRF 37) et H.264 (CRF 29, `faststart`) ; sans son.

| Fichier | Taille |
|---|---|
| `hero-1280.webm` | 2,1 Mo |
| `hero-1280.mp4` | 1,5 Mo |
| `hero-640.webm` | 0,8 Mo |
| `hero-640.mp4` | 0,5 Mo |
| `hero-poster-1280.webp` | 45 Ko |
| `hero-poster-640.webp` | 18 Ko |

# Capture du ticket d'ordre, à l'ouverture (ADR-115)

| | |
|---|---|
| Sujet | L'écran « Passer un ordre » de Floorlight : 9 000 Délice Holding, feu de risque à l'orange, graphique du cours |
| Données | Compte de démonstration ; cours **simulés** et étiquetés comme tels, aucun cours de fournisseur ; aucun ordre envoyé |
| Prise | 26/12/2026, Chromium, 1 760 px de large à l’échelle 2, recadrée sous la barre du haut puis réduite à 2 288 × 1 656 ; la tour du capital y figure |
| Fichiers | `ordre-feu-de-risque-v2-800.webp`, `-1440.webp`, `-2288.webp` (qualité 82). Une image remplacée change de nom : le navigateur garde `/media/` sept jours |

# Photo de l'ouverture et capture du tableau de bord (ADR-063)

> La photo n'est plus affichée depuis l'ADR-115 ; ses fichiers restent dans le dépôt.

| | |
|---|---|
| Sujet | Papiers de cotation (chandeliers, stop loss, take profit), une loupe, des lunettes, des crayons ; lumière naturelle, sans personne |
| Auteur | Kindel Media |
| Source | https://www.pexels.com/photo/magnifying-glass-on-top-of-document-6801648/ |
| Licence | Pexels License : usage gratuit, modification permise, attribution non requise. Crédit affiché par choix sur la page des sources |
| Contrôle | Marque du crayon et branche des lunettes floutées ; aucune autre marque lisible |

## Transformations de la photo

À partir du fichier 2 400 × 1 600 :

1. flou gaussien adouci (rayon 10, masque flouté de 14) sur l'étiquette du crayon et la branche des lunettes ;
2. noirs relevés à 190 et tons réchauffés (rouge × 1, vert × 0,965, bleu × 0,885) : l'encre garde 9:1 et l'accent profond 3,1:1 sur le pixel le plus sombre ;
3. AVIF (qualité 50) et WebP (qualité 72) en 960, 1 600 et 2 400 px de large.

| Fichier | Taille |
|---|---|
| `papiers-de-cotation-2400.avif` / `.webp` | 30 / 31 Ko |
| `papiers-de-cotation-1600.avif` / `.webp` | 19 / 18 Ko |
| `papiers-de-cotation-960.avif` / `.webp` | 10 / 9 Ko |

## Capture du tableau de bord (retirée)

Remplacée le 12/11/2026 par la photo du parquet du New York Stock Exchange (ADR-066 D5) ; les fichiers ont été supprimés le 13/11/2026 avec l'accord de l'utilisateur.

# Photo du bandeau « En pleine lumière » (pied de page, EXT-92)

| | |
|---|---|
| Sujet | La façade du New York Stock Exchange éclairée la nuit (fronton et chapiteaux), 03/12/2008 |
| Auteur | Georgio (Flickr, San Francisco) |
| Source | https://commons.wikimedia.org/wiki/File:NYSE_lit_up_at_night_(3122761205).jpg (original 3 872 × 2 592, téléchargé le 13/11/2026) |
| Licence | CC BY 2.0 (https://creativecommons.org/licenses/by/2.0/) : usage et modification permis, attribution requise ; crédit, licence liée et retouches dites sur la page des sources |
| Contrôle | Le recadrage écarte les drapeaux, les couronnes de Noël et les chandeliers du bas de la façade ; l'inscription du fronton, assombrie, n'est plus lisible |

## Transformations

Avec Pillow (environnement uv de market-engine) :

1. recadrage sur toute la largeur, au format 4:1, à partir de 2 % du haut (le fronton et les chapiteaux) ;
2. noir et blanc, contraste × 1,1 ;
3. assombrie dans le fichier même : le pixel le plus clair vaut 96 sur 255. Le texte ivoire (`#f7f7f4`) y garde au moins 5,9:1, au-dessus de l'AA pour un petit texte (4,5:1) ;
4. AVIF (qualité 50) et WebP (qualité 70) en 960, 1 600 et 2 400 px de large ; chargée à l'approche (`loading="lazy"`).

| Fichier | Taille |
|---|---|
| `fronton-nyse-nuit-2400.avif` / `.webp` | 33 / 37 Ko |
| `fronton-nyse-nuit-1600.avif` / `.webp` | 20 / 21 Ko |
| `fronton-nyse-nuit-960.avif` / `.webp` | 10 / 11 Ko |

# Médias de l'accueil et d'Apprendre (ADR-116)

Licence Pexels, lue le 24/12/2026 sur https://www.pexels.com/license/ : usage gratuit, modification permise, attribution non requise. Crédits affichés par choix sur la page des sources.

| Fichiers (`public/media/accueil/`) | Sujet | Auteur | Source |
|---|---|---|---|
| `tours-1920`, `tours-810` (`.mp4`, `.webp`) | Tours vues du sol | Sergey Meshkov | https://www.pexels.com/video/low-angle-shot-of-high-rise-buildings-8477689/ |
| `golfe-de-tunis-960/1600/2400` | Le golfe de Tunis, à Carthage selon la page | Mahmoud Yahyaoui | https://www.pexels.com/photo/harbor-in-tunis-in-sunlight-20190784/ |
| `colonnes-560/880` | Colonnes d'un musée de Londres | Kate Strilchuk | https://www.pexels.com/photo/columns-in-a-bank-museum-of-england-19582434/ |
| `ble-560/880` | Champ de blé | Disha Sheta | https://www.pexels.com/photo/golden-spikes-in-field-under-serene-sky-3112754/ |
| `billets-560/880` | Billets de plusieurs pays | Pratikxox | https://www.pexels.com/photo/close-up-shot-of-baknotes-7116354/ |
| `bibliotheque-720/1280` | Bibliothèque centrale de Liverpool | Michael D Beckwith | https://www.pexels.com/photo/elegant-dome-of-liverpool-central-library-31376504/ |

- **Vidéo** : secondes 8 à 20, boucle par un fondu de 1,2 s, 24 images par seconde, bruit réduit (`hqdn3d`), H.264 (CRF 30 et 31), sans son. La version 810 est recadrée en 3:4 pour le téléphone. 2,3 Mo et 0,8 Mo.
- **Photos** : AVIF et WebP ; marchés recadrés en 4:5, bibliothèque en 4:3.

# Vidéo du premier écran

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

# Photo de l'ouverture et capture du tableau de bord (ADR-063)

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

## Capture du tableau de bord

Faite le 12/11/2026 sur Floorlight, compte de démonstration « Trader », à 440 px de large (densité 2), dans les deux thèmes. Elle est recadrée en 4/5 (880 × 1 100) sous le bandeau de cours, en 880 et 560 px, AVIF (33 et 21 Ko) et WebP (44 et 27 Ko). Elle ne montre aucun cours d'un fournisseur tiers (ADR-029 D3) : le titre de la page, la valeur d'un portefeuille de concours en argent virtuel et sa répartition.

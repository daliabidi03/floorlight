# ADR-030 — Direction artistique « Verre et lumière »

- **Statut :** accepté le 04/11/2026 (choix de l'utilisateur parmi trois maquettes).
- **Exigences concernées :** UI-01, UI-02, UI-06, EXT-11, NFR-01, NFR-02, NFR-03.
- **Liens :** comparatif et captures dans [`docs/captures/design/directions/`](../captures/design/directions/README.md) ; identité dans [`docs/02`](../02-design-et-ux.md) §2 et §3 ; remplace le concept « La salle de marché, le soir ».

## Contexte

L'utilisateur juge le design trop basique et veut un effet « wow ». Trois directions ont été maquettées sur de vraies données : A « Salle de nuit », B « Verre et lumière », C « Éditorial financier ». Il a retenu B, à condition d'en mesurer le coût sur mobile et de l'alléger sans changer l'identité si la performance passe sous les seuils.

## D1 — L'identité

Le marché est de la lumière : elle traverse la planète et ressort décomposée en classes d'actifs. Police des titres : Sora (elle remplace Bricolage Grotesque, retirée des dépendances). Fond encre violette en sombre, cristal en clair. Quatre couleurs de rayon, une par classe d'actifs (`--ray-*`), distinctes du gain et de la perte : la couleur porte un sens et n'est pas un décor.

## D2 — Mesure du coût sur mobile (04/11/2026)

Lighthouse 13.5.0 mobile, médiane de 3 passages, version de production servie en HTTP/2 avec fichiers gzip -9. La plateforme était arrêtée (disque plein) : sans API, servie par un petit serveur local et non par Nginx. Ces chiffres servent à comparer, pas à conclure.

| Version | Note (passages) | FCP | LCP | TBT |
|---|---|---|---|---|
| `main`, référence | 89 (89, 90, 89) | 2,3 s | 3,2 s | 130 ms |
| B brute | 80 (80, 80, 80) | 2,8 s | 3,9 s | 200 ms |
| B, planète après le premier affichage, flou réduit, sans suivi de souris au tactile | 87 (86, 87, 87) | 2,3 s | 3,1 s | 220 ms |
| B, en plus calcul de la planète par tranches et 40 000 points | 74 (88, 60, 74), machine chargée | 2,4 s | 3,2 s | 650 ms |
| `main`, mesurée juste après | 84 (84, 79, 87), machine chargée | 2,3 s | 3,3 s | 260 ms |

CLS 0 et accessibilité 100 partout. La dernière paire est trop bruitée pour conclure ; son meilleur passage (88) rejoint celui de `main` sur la même série (87).

Trace chrome-devtools de B brute (390 × 844, densité 2, CPU ÷ 4, 4G rapide) : 60 images/s, 99e centile 17,7 ms, aucune image au-delà de 50 ms, CLS 0. **Limite :** le processeur graphique était celui d'un Apple M4 ; le coût réel du flou et de la 3D sur un téléphone d'entrée de gamme n'est pas mesuré.

Mesures écartées : 29 et 27 (Lighthouse visait un serveur de développement) ; 60 et 65 (serveur HTTP/1.1, sans multiplexage).

### Mesure finale sur la vraie plateforme (Nginx, vraies données, machine à charge 14)

`task lighthouse`, Lighthouse 13.5.0 mobile, médiane de 3 passages :

| Étape | Note (passages) | FCP | LCP | TBT | Requêtes | JS |
|---|---|---|---|---|---|---|
| B, premier allègement | 86 (57, 86, 87) | 2,4 s | 3,4 s | 190 ms | 60 | 472 Ko |
| Portail chargé au repos de la page | 85 (80, 86, 85) | 2,1 s | 2,8 s | 360 ms | 60 | 472 Ko |
| Portail chargé à l'approche de l'écran | 88 (81, 88, 88) | 2,1 s | 3,0 s | 240 ms | 26 | 397 Ko |
| **Planète après le premier geste, sur écran tactile** | **92 (92, 92, 93)** | 2,1 s | 2,9 s | 120 ms | 21 | 234 Ko |

CLS 0 et accessibilité 100 à chaque étape. **Limite :** sur téléphone, la planète 3D arrive après la mesure, au premier geste ou au bout de 5 s ; son coût reste réel pour le visiteur qui reste, il est seulement évité à celui qui repart.

## D3 — Allègement sur téléphone, à identité égale

1. **La planète attend le repos de la page** (`whenPageIsIdle`) : le test WebGL créait un contexte pendant le premier rendu. C'est ce qui ramène FCP et LCP au niveau de `main`.
2. **Calcul de la planète par tranches** (`buildLandPositions`) : une seule tâche gelait la page.
3. **40 000 points** sur téléphone (60 000 avant, 130 000 sur grand écran), sans anticrénelage sur écran dense.
4. **Flou de 10 px** sous 1 024 px (22 px sinon), sans saturation.
5. **Aucun suivi de souris** sur écran tactile.
6. **Portail de l'accueil chargé à l'approche de l'écran** (`useIsNearViewport`) : sur téléphone, il est loin sous le premier écran et pesait sur son affichage sans être vu.
7. **Planète différée sur écran tactile** (`usePlanetTurn`) : une sphère de verre dessinée en CSS occupe le premier écran ; la planète arrive en fondu au premier geste ou après 5 s. Grand écran inchangé.

## Conséquences

- Seuil Lighthouse mobile ≥ 90 tenu sur la vraie plateforme : 92.
- Les branches A et C restent locales, non poussées, jusqu'à la fin de la refonte.

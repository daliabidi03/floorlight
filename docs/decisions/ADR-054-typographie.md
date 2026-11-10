# ADR-054 — Typographie : Newsreader, Atkinson Hyperlegible Next et Mono

- **Statut :** accepté le 10/11/2026, décision prise en autonomie (programme de la semaine, lot C).
- **Exigence :** EXT-63 ; renforce UI-01 (`docs/02` §3).
- **Liens :** [ADR-013](ADR-013-identite-visuelle-mouvement-planete.md) D9 (chargement des polices), [ADR-030](ADR-030-direction-verre-et-lumiere.md) (polices précédentes), [ADR-001](ADR-001-stack.md).

## Contexte

La demande : des polices d'affichage et de texte « plus belles et moins générées par IA » que Sora et IBM Plex Sans, une police mono à chiffres tabulaires, gratuites, lisibles avec les accents français ; l'échelle, les interlignes et les espacements revus. Le texte était aussi jugé « serré » : l'échelle remise à zéro (ADR-013) ne définissait aucun interligne, le texte prenait celui de la police (environ 1,2).

## D1 — Les trois polices

| Rôle | Police | Pourquoi |
|---|---|---|
| Titres | **Newsreader** (Production Type, 2020) | une police à empattements de la presse : les titres prennent le ton d'un journal financier ; une identité qui ne ressemble pas aux interfaces générées |
| Texte | **Atkinson Hyperlegible Next** (Braille Institute, 2025) | dessinée pour la lisibilité : l, I et 1, 0 et O ne se confondent pas, ce qui compte pour un symbole ou un montant ; accents français, latin étendu |
| Chiffres, prix, code | **Atkinson Hyperlegible Mono** (Braille Institute, 2025) | la même famille, à chasse fixe : les colonnes de prix ne tremblent pas, les décimales s'alignent |

Toutes trois sous licence SIL Open Font 1.1, auto-hébergées avec Fontsource 5.3.0 (aucun appel à Google Fonts). Variables (graisses 200 à 800) : un fichier par police pour le français (« latin »), préchargé ; le latin étendu en `optional`, comme avant (ADR-013 D9). Poids du premier écran : 110 Ko (Newsreader 58, Atkinson Next 34, Atkinson Mono 18), contre 100 Ko avant.

**Écartées :** les polices que propose par défaut l'outil de design (Inter, IBM Plex, Fira, Poppins), justement celles qui donnent l'air « généré » ; Newsreader avec ses tailles optiques (132 Ko au premier écran, gain visible seulement aux petites tailles, où le texte n'est pas en Newsreader).

**Le logo ne change pas :** le nom « Floorlight » est un dessin (SVG d'après Sora), identité de la marque dans les deux thèmes ; la barre latérale l'affiche désormais aussi, au lieu d'un texte dans la police des titres.

## D2 — Graisses, approche et chiffres

- Titres en 500 ; grands titres et grands chiffres de l'accueil en 300 (200 est trop fin pour une police à empattements sur fond sombre).
- Approche moins serrée qu'avec Sora : −0,01 em pour les titres, −0,015 à −0,02 em aux grandes tailles (−0,03 à −0,05 em avant).
- Un grand chiffre en police de titre prend des chiffres alignés et tabulaires (`lining-nums tabular-nums`).

## D3 — Interlignes

| Taille | Interligne |
|---|---|
| 12 px, 14 px | 1,5 ; 1,55 |
| 16 px (texte courant, et toute la page par défaut) | 1,6 |
| 20 px, 24 px | 1,45 ; 1,3 |
| 32 px, 44 px (titres) | 1,2 ; 1,12 |

L'échelle des tailles ne change pas (12 · 14 · 16 · 20 · 24 · 32 · 44 px) : elle tient déjà la règle « aucune donnée sous 14 px ».

## Conséquences

- `src/styles/fonts.css`, `index.html` (préchargement), `src/styles/global.css` (familles, interlignes), `e2e/fonts.spec.ts` (fichiers attendus) ; crédits de la page des sources et du design system.
- Les hauteurs de texte changent : les squelettes qui imitent une ligne (« rien ne bouge au chargement ») sont vérifiés par `e2e/screens.spec.ts`.

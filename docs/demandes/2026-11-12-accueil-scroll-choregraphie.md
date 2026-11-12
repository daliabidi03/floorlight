# Demande de l'utilisateur du 12/11/2026 : refonte de l'accueil en page « scroll-chorégraphiée »

> Enregistrée mot pour mot. À relire à chaque reprise, avec le journal de bord.

```text
Nouvelle tâche : refonte de la page d'accueil en page « scroll-chorégraphiée », d'après
la spécification de design ci-dessous. Tu es l'ingénieur senior : décide, construis,
vérifie et avance sans t'arrêter jusqu'à la fusion. Mêmes règles que d'habitude
(ADR, « Décisions prises à ta place », tests et commit séparés, 0 €, rien d'inventé).

══ Contrainte immédiate : la professeure consulte le site ══
Elle regarde le site par le tunnel sur le port 5443 jusqu'à lundi.
- Ne redémarre pas la plateforme. Ne reconstruis aucun conteneur en journée.
- Travaille avec task dev:web et des tests ciblés.
- Fais la reconstruction du seul conteneur web et les parcours réels la nuit, entre
  1 h et 7 h, puis vérifie que https://localhost:5443 répond avant 7 h.

══ Ce qu'on reprend : la méthode, adaptée à Floorlight ══
Registre éditorial « Didone » : une seule famille serif pour tout l'accueil, du petit
texte espacé (10,5 px, majuscules, +0,18 em, graisse 500) jusqu'au mot-logo en taille
d'affiche. Bodoni Moda variable (opsz 6..96), romain et italique, gratuite. Une police
script (Caveat Brush) trois fois au plus, légèrement inclinée (1 à 2°), comme la marque
humaine. Filets fins, aucun arrondi, aucune ombre, aucun dégradé, beaucoup de blanc.
Courbe d'animation cubic-bezier(.16,1,.3,1).

Couleurs : fond plâtre #F7F7F4, papiers #F1F1ED / #E4E5E0, encre presque noire #070707,
sauge #B7BAA9 en secondaire. PAS DE ROSE : j'ai déjà demandé de retirer le rose et le
violet de l'accueil. Remplace l'accent rose et les bandes roses par l'accent unique de
Floorlight (celui du logo) et par une teinte claire tirée de lui pour les bandes.
Rationne l'accent : les moments script, les numéros d'index, les chiffres du tableau,
la barre de progression et un seul bouton. Le reste des pages du site ne change pas.

══ Structure de la page ══
Trois étages épinglés (300 à 360 svh, intérieur position: sticky, top 0, hauteur 100svh,
overflow hidden), entre des bandes normales sur fonds alternés. Toutes les valeurs
animées sont des propriétés CSS écrites par UN SEUL gestionnaire de défilement limité
par requestAnimationFrame.

1. Accueil (300 svh) : une photo de nature morte financière, chaude et en lumière
   naturelle, sans personne (bureau de salle de marché, carnet, pièces, papiers de
   cotation…), sur tout l'étage en mix-blend-mode: multiply, qui grandit de 1,04 à
   1,11 et monte de 3 % au défilement. Au-dessus, le mot-logo FLOORLIGHT en Bodoni 600,
   interligne 0,8, approche -0,05 em, imprimé dans la photo. Calcule sa taille selon
   son nombre de caractères : font-size: min(clamp(3.5rem,34vw,20rem), calc(88vw /
   (chars * .60))) avec white-space: nowrap, pour qu'il ne soit jamais coupé. Une ligne
   script au-dessus, et trois bandeaux fins en bas, plus foncés que le texte gris pour
   rester lisibles sur la photo. Le bloc de texte monte de 46 px et s'efface.
2. Révélation (320 svh) : la vidéo actuelle de Hong Kong la nuit remplit l'étage,
   révélée du bas vers le haut par clip-path: inset(0 0 calc(100% - var(--p) * 100%) 0).
   Au centre, un grand titre en mix-blend-mode: difference, couleur #fff, qui s'inverse
   sur le fond clair puis sur la vidéo et s'efface à la fin. La légende en bas à gauche
   n'apparaît qu'après 45 % de la révélation. Le crédit de la vidéo reste dans la page
   des sources.
3. Les quatre marchés (360 svh), sur presque noir, deux colonnes. À gauche, un titre
   avec une partie en italique, puis quatre lignes filetées à 0,28 d'opacité : Actions,
   Obligations, Matières premières, Devises. Chaque ligne a son numéro dans l'accent,
   son nom en gras et, alignés à droite, son vrai nombre d'instruments lu dans l'API.
   Elles s'allument une à une avec floor(p * 4). Ne touche au DOM que quand l'index
   change. À droite, une vraie capture du tableau de bord dans un cadre 4/5, qui passe
   de 1,08 à 1,00, avec une étiquette pleine dans l'accent dans son coin bas gauche.
4. Bandes entre et après les étages :
   - une grande phrase avec une partie en italique et un mot en script, sur trois
     colonnes à titre gras : Apprendre, Trader, Analyser ;
   - un tableau à lignes filetées : « Ce que vous trouvez ici », avec le nom du module,
     une description en italique et un vrai chiffre dans l'accent (instruments, places,
     niveaux de la Salle des jeux, leçons…), lu dans l'API et jamais inventé, sur deux
     colonnes sous 700 px. Les boutons « ? » des chiffres (EXT-20) restent ;
   - une FAQ en éléments details natifs, avec un « + » fait en CSS seul.
5. Animation atome par atome : chaque titre, chapeau, phrase et légende est découpé en
   mots (span inline-block) qui montent de 0,4 em avec 38 ms de décalage par mot. Chaque
   colonne, ligne et cellule de tableau, ligne de la FAQ, bandeau, bouton, lien de la
   barre et ligne du pied de page a son attribut data-rev et un délai --d de 40 à 90 ms
   fois son index. Un seul IntersectionObserver, seuil 0,12.

══ À garder ══
La barre de navigation pour tout le monde, le pied de page à colonnes, les liens vers
les sources officielles, le bouton du thème, Dali et la cloche. Thème sombre : même
mise en page sur fond presque noir, avec la photo en mix-blend-mode: screen au lieu de
multiply. Rien d'inventé : aucun témoignage, partenaire, prix ou chiffre faux.

══ Qualité exigée ══
- prefers-reduced-motion : aucun épinglage animé ni découpage en mots. La révélation
  retire son clip-path ET le titre revient à un mélange normal, sinon il disparaît.
- Aucun débordement horizontal à 320, 390, 768, 1280 et 1440 px. Sur téléphone, des
  étages plus courts, et le mot-logo jamais coupé.
- Contraste AA partout, y compris le titre en difference, qu'il faut mesurer.
- Lighthouse de l'accueil sur téléphone : performance ≥ 90, accessibilité 100, CLS 0.
  Images en AVIF ou WebP, sous licence libre, avec chargement différé et crédits dans
  les sources.
- Tests : composant de l'accueil, mouvement réduit, débordement à toutes les largeurs,
  parcours e2e de l'accueil. Boucle de design (1440, 768, 390 px, deux thèmes) et
  critique indépendante par sous-agent. ADR de la refonte.

══ Spécification d'origine, pour référence ══
(Elle décrit une parfumerie fictive, « Orris ». Reprends la technique et le registre,
pas le contenu, le nom ni le rose.)
```

## Annexe : spécification d'origine collée par l'utilisateur (référence de technique et de registre seulement)

```text
# Summary

A scroll-choreographed LANDING page for a boutique product house (built here as 'Orris', a natural perfumery). Didone editorial register: plaster off-white #F7F7F4 ground with tinted bands in blush #F3D6DC and #F5D9DF and paper #E4E5E0, near-black #070707 ink, sage #B7BAA9 as a secondary, and dusty pink #EF6F79 as the dominant accent. Bodoni Moda carries EVERYTHING, roman and italic, from 10.5px small-caps furniture at +0.18em to a poster wordmark; Caveat Brush appears three times only, always in pink, always slightly rotated, as the human mark against the Didone's formality. THREE pinned stages: (1) a hero where a still-life photograph fills the pin in mix-blend-mode: multiply and scales gently, with the wordmark sitting ON TOP at poster scale so the letterforms read through the bottles rather than over them, plus a script overline and three mono straps pinned across the base; (2) a strip stage where a second photograph is revealed from the bottom up by clip-path: inset(0 0 calc(100% - p*100%) 0), with a large headline above it in mix-blend-mode difference that fades out as the image completes, and a caption that fades IN only after the reveal is 45 percent done; (3) a notes stage on near-black where four composition rows light cumulatively beside a product still that slowly scales down, each row carrying a pink index, a name and a right-aligned duration. Between and after them: a blush statement band with three columns, a price table of ruled rows with pink figures and italic descriptions, and an FAQ. Every headline, lede and column splits into per-word spans on a 38ms stagger and every row, cell and strap carries its own delay, so about 170 elements move independently.

# Style

Didone editorial. One serif family doing every job from tiny tracked furniture to a poster wordmark, one script face used sparingly as the human mark, one dusty pink accent, and photography that is multiplied into the page rather than placed on it. Hairline rules, zero radii, generous white space, and blush used as a full band rather than as a tint on components.

## Spec

Palette: plaster #F7F7F4 ground, papers #F1F1ED / #E4E5E0 / #E7E7E4, blush bands #F3D6DC and #F5D9DF, near-black #070707, sage #B7BAA9 and #AEB1A0, navy #071521, grey #999999, and dusty pink #EF6F79 as the dominant accent. Typography: Bodoni Moda variable (opsz 6..96) at 400/500/600, roman AND italic, used for absolutely everything including the small furniture, which runs at 10.5px, letter-spacing .18em, uppercase, weight 500. Add Caveat Brush in pink for at most three moments on the page, each rotated one or two degrees. Display tracking runs -.03em to -.05em; furniture runs +.16em to +.18em. Radii 0, no shadows, no gradients. Photography must be warm, natural-light, unpeopled still life; place it with mix-blend-mode: multiply on the light grounds so the ink of the type passes through it. Ration pink to: the script moments, the index numerals, the prices, the progress rail and one button. Ease with cubic-bezier(.16,1,.3,1).

# Layout & Structure

Three tall pinned stages (300svh to 360svh), each a position:sticky inner at top:0, height:100svh, overflow:hidden, interleaved with normal bands on alternating tinted grounds. Every animated quantity is a CSS custom property written by ONE rAF-throttled scroll handler.

## Multiply-blended photographic hero

A 300svh stage on the plaster ground. The photograph is absolutely positioned across the whole pin with mix-blend-mode: multiply and object-fit cover, scaling from 1.04 to 1.11 and drifting up 3 percent as the stage scrubs. ABOVE it sits the type block, which lifts 46px and fades out: a Caveat Brush overline in pink, then the wordmark in Bodoni 600 at poster scale with line-height .8 and letter-spacing -.05em. Because the image is multiplied and the type is not, the letterforms read as printed into the still life. SIZE THE WORDMARK FROM ITS CHARACTER COUNT: font-size: min(clamp(3.5rem,34vw,20rem), calc(88vw / (chars * .60))) with white-space:nowrap; Bodoni runs wide, around .60em average advance, so a bare vw that suits a five-letter word will clip a nine-letter one, and overflow:hidden on the pin hides that from a page-level overflow check. Pin three mono straps across the base, and give THEM a darker value than the shared furniture class, because grey furniture washes out where it crosses the bright part of a photograph.

## Bottom-up image reveal

A 320svh stage. A second photograph fills the pin clipped to clip-path: inset(0 0 calc(100% - var(--p) * 100%) 0), so it wipes upward from the bottom edge as the stage scrubs. A large headline sits above it, absolutely centred, in mix-blend-mode: difference with colour #fff so it inverts against both the pale ground and the photograph as the image climbs past it, fading out as the reveal completes. A bottom-left caption fades in only after the reveal passes 45 percent, so it never sits on empty ground. Under reduced motion the clip-path must be removed AND the headline returned to normal blending, or it disappears.

## Composition rows on near-black

A 360svh stage on near-black, two columns. Left: an italic-accented headline, then four ruled rows at 0.28 opacity laid out as a pink index numeral, a bold name and a right-aligned duration, lighting cumulatively as floor(p * 4) advances. Right: a product still in a 4/5 frame scaling from 1.08 down to 1.00 as the stage runs, with a solid pink pill label pinned to its lower-left corner. Only touch the DOM when the row index changes.

## Bands and per-atom motion

Between the pins: a blush band carrying one large statement with an italic clause and a rotated script phrase, over three columns of bold-label paragraphs; then a paper band with a price table of ruled rows (name, italic description, pink figure) collapsing to two columns under 700px; then a blush FAQ of native details rows with a CSS-only plus. Split every headline, lede, statement and caption into per-word inline-block spans rising 0.4em on a 38ms incremental delay, and give every column, table row, table cell, composition row, FAQ summary, hero strap, button, nav link and footer line its own data-rev attribute with a --d delay of 40 to 90ms times its index. Reveal with one IntersectionObserver at threshold 0.12.

# Special Components

## Component

Photograph in mix-blend-mode multiply beneath poster Didone type, so the letterforms print through the picture

## Component

Bottom-up clip-path image reveal with a difference-blended headline crossing it

## Component

Script-face accents in pink, rotated, rationed to three moments against an otherwise strict Didone

## Component

Composition rows advancing on a scroll-derived index beside a scaling product still
```

## Réponses de l'utilisateur du 12/11/2026 (après le premier résumé), mot pour mot

```text
Réponses à tes décisions :

1. EXT-86 : oui, ajoute cette refonte à docs/01 comme EXT-86, avec son critère
   d'acceptation (autorisation explicite).
2. EXT-11 : oui, modifie-la. La planète n'est plus exigée sur l'accueil. Elle reste sur
   Découvrir, Marchés et le tableau de bord. Note-le dans l'ADR-063 et la matrice.
3. Les 34 anciens fichiers de l'accueil : oui, lance la commande git rm préparée, pendant
   la série de nuit, avant task check. Vérifie ensuite qu'aucun import ni test ne les
   cite encore.
4. Salle des jeux : ajoute cette nuit l'endpoint public du nombre de niveaux et sa ligne
   dans « Ce que vous trouvez ici ». La reconstruction de market-engine est autorisée
   dans la même fenêtre de nuit (1 h – 7 h), en plus du conteneur web.
5. Sens de la révélation : garde le bas vers le haut.

Le reste de ton plan de nuit est validé : task check, reconstruction, parcours réels,
Lighthouse, retour au mode réel différé, fusion de la PR #49 seulement si tout est vert,
et https://localhost:5443 qui répond avant 7 h. Ensuite, fais le résumé et continue.
```

## Changement de plan de l'utilisateur du 12/11/2026 (après-midi), mot pour mot

```text
Changement de plan : je veux le nouvel accueil en ligne maintenant, avec la coupure la
plus courte possible pour la professeure.

1. Maintenant : lance le git rm préparé des 34 anciens fichiers et de leurs deux tests,
   vérifie qu'aucun import ni test ne les cite encore, puis lance task check (plateforme
   en marche, interface isolée).
2. Sécurité de retour : avant de construire, étiquette les images actuelles de web et de
   market-engine (docker tag … :avant-accueil) pour pouvoir revenir en arrière en une
   commande.
3. Construis seulement les images web et market-engine pendant que les anciens
   conteneurs tournent. Vérifie d'abord la charge (sous 10) et le disque.
4. Bascule rapide : docker compose up -d --no-deps --wait sur web, market-engine et les
   services qui partagent l'image de market-engine. Rien d'autre ne redémarre, et la
   coupure doit durer moins d'une minute.
5. Contrôle immédiat : https://localhost:5443 répond, le nouvel accueil s'affiche,
   l'endpoint public des niveaux répond, le mode est réel différé et la console est
   propre.
6. Parcours réels ciblés seulement : accueil, liens publics, thème et audit du site.
   Pas la série complète en journée.
7. Si tout est vert : fusionne la PR #49 tout de suite. La série complète des parcours
   réels et Lighthouse restent cette nuit (1 h – 7 h). Si un point échoue cette nuit,
   corrige-le dans une nouvelle PR.
8. Si la bascule échoue : reviens immédiatement aux images :avant-accueil pour que le
   site reste accessible, puis cherche la cause.

Fais-moi un résumé court dès que le site répond avec le nouvel accueil.
```

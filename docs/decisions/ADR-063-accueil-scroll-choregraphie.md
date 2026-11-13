# ADR-063 — Accueil « scroll-chorégraphié », registre Didone

- **Statut :** accepté le 12/11/2026, décisions prises en autonomie (demande du 12/11/2026, [`docs/demandes/2026-11-12-accueil-scroll-choregraphie.md`](../demandes/2026-11-12-accueil-scroll-choregraphie.md)).
- **Exigences :** **EXT-86** (ajoutée à `docs/01` le 12/11/2026, autorisation explicite de l'utilisateur) ; UI-01, EXT-19, EXT-20, EXT-62, NFR-02, NFR-10 ; EXT-11 modifiée (D1).
- **Liens :** remplace la composition de l'accueil d'[ADR-033](ADR-033-accueil-premium.md) D1 et D3 ; garde sa vidéo (D2), ses fiches de source (D4) et son avertissement (D8). [ADR-054](ADR-054-typographie.md) (polices du reste du site), [ADR-029](ADR-029-site-public.md) D3 (cours de tiers).

## Contexte

L'utilisateur demande une refonte de la page d'accueil d'après une spécification de design (une parfumerie fictive, « Orris ») dont on reprend la technique et le registre, pas le contenu ni le rose. Les points demandés :
- **registre** : « Didone », Bodoni Moda pour tout, Caveat Brush trois fois au plus, filets, aucun arrondi, aucune ombre, aucun dégradé ;
- **couleurs** : plâtre, papiers, encre presque noire, sauge, et l'accent unique de Floorlight à la place du rose ;
- **structure** : trois étages épinglés entre des bandes ;
- **animation** : un seul gestionnaire de défilement, un seul IntersectionObserver, une animation atome par atome ;
- **qualité** : mouvement réduit, aucun débordement, AA partout, Lighthouse téléphone ≥ 90/100 et CLS 0.

Contrainte : la professeure consulte la plateforme jusqu'à lundi ; seul le conteneur web peut être reconstruit, la nuit.

## D1 — Structure : trois étages épinglés, trois bandes

| # | Bloc | Contenu | Fond |
|---|---|---|---|
| 1 | Étage « ouverture » (300 svh, 200 sur téléphone) | photo de papiers de cotation en `multiply` (`screen` en sombre), mot-logo FLOORLIGHT, ligne script, phrase, un bouton dans l'accent, trois bandeaux (à quoi sert la page, argent virtuel, gratuité) | plâtre |
| 2 | Bande « phrase » | « Comprendre les marchés *en y passant des ordres,* avec de l'argent *virtuel.* » ; Apprendre, Trader, Analyser | teinte de l'accent |
| 3 | Étage « révélation » (320 svh) | la vidéo du port de Hong Kong (ADR-033 D2) révélée du bas vers le haut ; titre en `difference` ; légende après 45 % | plâtre |
| 4 | Étage « quatre marchés » (360 svh) | Actions, Obligations, Matières premières, Devises, leur vrai nombre d'instruments et leur « ? » (EXT-20) ; capture du tableau de bord | presque noir |
| 5 | Bande « Ce que vous trouvez ici » | Marchés, Places de cotation, Académie, Stratégies, Sources officielles : un vrai chiffre chacun | papier |
| 6 | Bande « Questions fréquentes » | cinq `details` natifs | teinte de l'accent |

**Ce que la page ne contient plus :** le résumé des marchés, les classements, la planète, la vitrine des stratégies, l'économie, les titres du jour. La spécification décrit une page complète et n'en parle pas. Ces contenus restent ailleurs : Marchés, Découvrir (planète interactive), tableau de bord (planète compacte).

**EXT-11 modifiée (décision de l'utilisateur du 12/11/2026) :** son critère plaçait la planète « dans une section à elle de la page d'accueil » (décision du 05/11/2026). La planète n'est plus exigée sur l'accueil ; elle reste sur Découvrir, Marchés et le tableau de bord. `docs/01` et la matrice sont mis à jour.

**Fichiers de l'ancien accueil :** 34 fichiers ne sont plus importés (sections, graphiques, utilitaires), avec deux tests. Retirés avec l'accord de l'utilisateur du 12/11/2026 (règle d'or 10), pendant la série de nuit, avant `task check` ; aucun import ni test ne les cite plus.

## D2 — Le mouvement : un gestionnaire, un observateur

- **Un seul gestionnaire de défilement** (`useScrollChoreography`) :
  - limité par `requestAnimationFrame` ;
  - mesure chaque `[data-stage]`, puis écrit sa progression `--p` (0 à 1) : toutes les mesures d'abord, toutes les écritures ensuite, donc aucune mise en page forcée ;
  - écrit aussi `--page-p` sur la barre de progression ;
  - ne touche au DOM que si une valeur change : `data-lit` de l'étage 3 (floor(p × 4), la première ligne allumée dès l'arrivée), `data-faded` de l'ouverture (au-delà de 70 %, le bloc de texte effacé ne se tabule plus).
- **Tout le reste est calculé par le CSS** à partir de `--p` :
  - la photo : de 1,04 à 1,11, et monte de 3 % ;
  - le bloc de texte : monte de 46 px et s'efface ;
  - le masque de la vidéo, l'effacement du titre, l'apparition de la légende ;
  - la capture : de 1,08 à 1,00.
- **Un seul IntersectionObserver** (`useRevealObserver`, seuil 0,12) : chaque `[data-rev]` et `[data-words]` du document reçoit `data-in` une fois. Cela vaut pour les colonnes, lignes et cellules du tableau, les questions, les bandeaux, les boutons, les liens de la barre et les lignes du pied de page, chacun avec un délai `--d` de 40 à 90 ms par rang. Les titres, chapeaux, phrases et légendes sont découpés en mots (`span` en ligne) qui montent de 0,4 em, à 38 ms d'intervalle.
- **Hors de l'accueil, aucun effet :** les styles d'apparition ne valent que sous `html[data-choreography]`, posé par l'accueil avant le premier affichage et retiré en le quittant.
- **Masque de la révélation (sens confirmé par l'utilisateur le 12/11/2026) :** la spécification écrit `inset(0 0 calc(100% - p × 100%) 0)`, ce qui découvre l'image du haut vers le bas. La demande dit « du bas vers le haut » : le masque retenu est `inset(calc(100% - p × 100%) 0 0 0)`.
- **Courbe :** `cubic-bezier(.16, 1, .3, 1)`.

## D3 — Registre Didone limité à l'accueil, polices à adresse stable

- `html[data-home]`, posé par l'accueil seulement, redéfinit les jetons du site (`--bg`, `--text`, `--accent`, polices, rayons à 0). Ils valent pour la barre, le pied de page et les fiches « ? » rendues hors de la page. **Le reste du site ne change pas.**
- **Polices :**
  - Bodoni Moda (romain et italique, axes de graisse et de taille optique) ;
  - Caveat Brush, réduite aux minuscules françaises de ses trois phrases (23 Ko) ;
  - toutes deux sous SIL OFL 1.1, sans nom de police réservé.
- **Adresse stable :** pour précharger Bodoni sur `/` seulement, les fichiers de polices sont copiés de Fontsource 5.3.0 dans `public/fonts/`, avec leurs licences. Le script `public/font-preloads.js` (externe, la politique de sécurité interdit le script en ligne) précharge les faces du premier écran de chaque page :
  - l'accueil : Bodoni romain et Caveat ;
  - connexion et inscription : Newsreader et Atkinson Next ;
  - le reste du site : les trois polices.
  Sans cela, une police préchargée sans servir gaspille la bande passante du premier écran, et la console le signale. Les paquets npm de polices sont retirés (ADR-001), et Nginx garde `/fonts/` une semaine.
- **Nombres :** Bodoni Moda ne dessine pas l'espace fine insécable (U+202F) de fr-FR, ce qui donnait « 1105 ». `formatCount` met l'espace insécable (U+00A0). La ponctuation haute (« : ? ! ») est précédée d'une espace insécable.

## D4 — Données : tout vient de l'API

Chaque nombre est lu dans les routes publiques existantes :

| Nombre | Route |
|---|---|
| instruments par classe, instruments, indices, places | `market/public/figures` |
| leçons publiées | `public/academy` |
| stratégies comparées | `market/public/overview/strategies` |
| institutions officielles | `market/public/sources` |

Tant qu'un nombre n'est pas arrivé, la page affiche « — » ; la place du « ? » est réservée, donc rien ne bouge à son arrivée.

**Salle des jeux (autorisée par l'utilisateur le 12/11/2026, reconstruction de `market-engine` dans la fenêtre de nuit) :** nouvelle route publique `GET /api/v1/market/public/game-room/figures`. Elle donne :
- les niveaux ouverts aux joueurs, c'est-à-dire activés par l'administrateur (EXT-49) et dont le scénario est jouable ;
- le nombre de chapitres ;
- la répartition par nature (Fictif, Simulé, Réel).

Elle ne contient rien d'un joueur et elle est mise en cache 10 minutes. La passerelle l'ouvrait déjà (`/api/v1/market/public/**`). Le calcul est une fonction pure du domaine (`public_level_counts`), testée sur un niveau désactivé et un scénario archivé. La ligne « Salle des jeux » du tableau montre ce nombre, avec son « ? » qui détaille les natures.

## D5 — Images

**Photo de l'ouverture :** « Magnifying Glass on Top of Document », de Kindel Media sur Pexels (licence Pexels : usage gratuit, modification permise). C'est une nature morte de papiers de cotation (chandeliers, stop loss, take profit), en lumière naturelle et sans personne. Retouches :
- marques du crayon et des lunettes floutées ;
- tons réchauffés ;
- noirs relevés à 190 (D7) ;
- formats AVIF et WebP, en 960, 1 600 et 2 400 px.

C'est la plus grande image du premier écran : chargée tout de suite (`fetchpriority="high"`), jamais en différé.

**Capture du tableau de bord :** faite le 12/11/2026, sur le compte de démonstration, à 440 px de large, puis recadrée en 4/5 sous le bandeau de cours. Elle ne montre aucun cours de Yahoo Finance : un visiteur n'y a pas droit (ADR-029 D3). On y voit seulement :
- le titre de la page ;
- la valeur d'un portefeuille de concours en argent virtuel ;
- sa répartition.

Une capture par thème (clair, sombre), en AVIF et WebP, chargée en différé.

Les crédits sont sur la page des sources.

## D6 — Moins d'animations

- Aucun épinglage : les étages prennent la hauteur de leur contenu.
- Aucun mot découpé, aucune apparition cachée, aucun gestionnaire de défilement.
- La révélation retire son masque, et son titre revient au mélange normal, en blanc sur la vidéo ; sinon il disparaîtrait sur le fond clair.
- Toutes les lignes de l'étage 3 sont allumées.
- La vidéo reste en image fixe.

## D7 — Contrastes mesurés

| Élément | Mesure |
|---|---|
| Encre sur la photo de l'ouverture, pire pixel | 9,0:1 |
| Ligne script dans l'accent profond (#6E5210) sur la photo, pire pixel | 3,1:1 (grand texte) |
| Bandeaux (#2B2B27) sur la photo, pire pixel | 6,3:1 |
| Titre en `difference` sur le plâtre | 18,6:1 |
| Titre en `difference` sur la vidéo à 100 % de luminosité | **13,5 % des pixels sous 3:1** |
| Titre en `difference` sur la vidéo à 30 % de luminosité | 4,1:1 au minimum, sur toute l'image fixe |
| Légende blanche, vidéo remontée à 45 % une fois le titre effacé | 4,7:1 au minimum |
| Ligne éteinte (#7C7C74) sur presque noir | 4,8:1 |
| Accent (#806014) sur plâtre | 5,4:1 |
| Accent (#806014) sur papier | 5,2:1 |
| Accent (#806014) sur la bande | 4,7:1 |

**La vidéo est assombrie à 30 %** tant que le titre la traverse.

**« Lignes à 0,28 d'opacité » :** du texte à 28 % d'opacité tombe sous AA. La demande exige AA partout. Les 0,28 s'appliquent donc aux filets des lignes éteintes, et le texte éteint prend le gris le plus sombre qui garde 4,5:1. L'allumage reste visible : le texte passe de #7C7C74 à #F7F7F4, et le numéro de l'or éteint à l'or.

Les mesures sont faites sur les fichiers d'images, par script (Pillow), et l'analyse axe de `e2e/home.spec.ts` tourne dans les deux thèmes.

## D8 — L'accent : la dalle allumée du logo

- Le rose et le violet sont retirés de l'accueil. L'accent est l'or de la dalle allumée du logo : #806014 en clair, #E3BD76 en sombre. Les bandes prennent une teinte claire tirée de lui (#EFE7D3, et #19150D en sombre).
- L'accent est rationné à :
  - les trois moments script ;
  - les numéros ;
  - les chiffres du tableau ;
  - la barre de progression ;
  - un seul bouton.
- Le bouton de la barre devient à l'encre.

## D9 — La barre et le pied de page

- La barre et le pied de page sont gardés. Une session ouverte retrouve Dali et la cloche dans la barre publique, comme dans l'application.
- Sur l'accueil, la barre est pleine et sans flou : un flou recalculé sur une photo qui bouge coûterait cher.

## D10 — Lighthouse : le mot-logo tout de suite, la suite de la page à part (13/11/2026)

**Mesure de la nuit, sur téléphone, médiane de 3 passages :** performance **81** (cible 90), accessibilité 100, CLS 0. FCP 2,6 s, LCP 4,1 s. L'élément le plus grand était le mot-logo FLOORLIGHT, caché jusqu'à la montée de ses mots ; le script principal pesait 156 Ko, dont 55 % inutilisés au premier écran.

**Deux corrections :**
- **Le mot-logo et sa phrase s'affichent dès le premier rendu** (`Words` avec `isImmediate`). Un mot seul n'a pas besoin de monter ; le bloc de texte monte de 46 px et s'efface toujours au défilement.
- **Tout ce qui suit l'ouverture arrive dans un script à part** (`HomeBelowFold`, 7 Ko compressés), chargé juste après le premier rendu. L'ouverture fait au moins un écran entier : la suite arrive hors de la vue, sans décalage. À son arrivée, la page refait la mesure des étages et l'observation des éléments (`contentVersion`).

**Mesure après correction :** performance **92** (92, 92, 92), accessibilité 100, CLS 0, sur la plateforme réelle (`task lighthouse`). Parcours réels de l'accueil, des liens publics et de l'audit du site : 25 réussis.

## Conséquences

- Fichiers :
  - `features/home` : composants, hooks, `utils/choreography.ts`, `home.css` ;
  - `public/fonts`, `public/font-preloads.js`, `public/media/accueil` ;
  - Nginx.
- Tests :
  - `choreography.test.ts`, `format-count.test.ts` ;
  - `HomePage.test.tsx`, `HomePage.reduced-motion.test.tsx` ;
  - `e2e/home.spec.ts` (cinq largeurs, deux thèmes, mouvement réduit), `e2e/fonts.spec.ts`, `e2e/public-links.spec.ts`.
- Le sens de la révélation, du bas vers le haut, est confirmé par l'utilisateur le 12/11/2026.
- Rien n'est reporté.

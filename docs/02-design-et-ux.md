# Design & UX — Floorlight

> Référence visuelle et ergonomique du projet. Toute nouvelle page ou composant respecte ce document. En cas de doute : clarté d'abord, effet ensuite.

---

## 1. Intention

Trois mots : **Clair · Vivant · Digne de confiance.**

- **Clair** : n'importe qui comprend chaque écran sans aide : une seule interface, guidée.
- **Vivant** : les prix bougent, les chiffres réagissent, l'utilisateur sent qu'il est dans une vraie salle de marché.
- **Digne de confiance** : chiffres exacts, sources affichées, données simulées toujours signalées.

Un professionnel doit aussi y être efficace : raccourcis clavier (`Ctrl+K`…), pages qui ne se surchargent pas. *(Décision du 28/10/2026 : un seul mode, guidé ; le Mode Pro et la palette pour daltoniens sont abandonnés.)*

---

## 2. Concept visuel : une famille, deux espaces (ADR-064, 12/11/2026)

Le nom **Floorlight** (« la lumière du *trading floor* ») porte le concept : la salle s'éclaire, et voir clair dans le marché est la promesse du produit. L'or de la dalle allumée du logo est le seul accent du site.

| Espace | Thème | Registre |
|---|---|---|
| **Partie publique** (accueil, Découvrir, Marchés et Places pour un visiteur, Apprendre, Sources, À propos, Design, connexion et inscription) | clair, fixe | « Didone » de l'accueil (ADR-063) : Bodoni Moda pour tout, fond crème, bleu marine, or en petite touche (palette du flyer, voir la dernière section), filets fins, aucun arrondi, aucune ombre, aucun dégradé |
| **Application** (tout ce qui suit la connexion) | clair, fixe (ADR-114) | fond crème, cartes blanches, bleu marine pour l'action, une carte vedette marine par écran au plus, titres et texte en Atkinson Hyperlegible ; le cadre complet est celui du tableau de bord (EXT-89) |

- **Aucun bouton de thème** (EXT-88) : `public/space-init.js` pose `data-space` et `data-theme` sur `<html>` avant le premier affichage ; le cadre de la page le confirme.
- Les deux espaces partagent le logo, l'or et la police des titres.
- La direction « verre et lumière » (ADR-030 : fond de lumière violet, cartes floutées, lueur au survol) est retirée ; les cartes sont pleines.
- **Couleurs de classe d'actifs** : `--ray-equity`, `--ray-bond`, `--ray-commodity`, `--ray-forex`, jamais un gain ou une perte. Les séries de graphiques gardent la palette Okabe-Ito (ADR-019 D7).
- **Sans carte graphique** : `data-rendering="light"` arrête les animations continues, et le globe laisse la place à la carte 2D (ADR-030 D4).

### La planète (EXT-11)

Globe three.js partout où WebGL le permet : accueil, tableau de bord, Découvrir. Choisir une ville le fait tourner vers elle, par le chemin le plus court ; les boutons de villes restent l'accès au clavier. Sans WebGL, la carte 2D interactive. Sur écran tactile : sphère dessinée en CSS sur l'accueil, puis le globe en fondu au premier geste ou après 5 s ; carte 2D dans le tableau de bord.

---

## 3. Design tokens (`apps/web/src/styles/tokens.css`)

### Couleurs — application (thème sombre, fixe ; remplacé par l'ADR-114, voir la dernière section)

| Token | Valeur | Usage |
|---|---|---|
| `--bg` | `#0A0A0B` | fond de page, presque noir |
| `--surface-1` | `#131315` | cartes, à peine plus claires |
| `--surface-2` | `#1C1C1F` | cartes imbriquées, survol |
| `--border` | `#2A2A2E` | bordures d'un pixel |
| `--text` | `#F4F2EC` | texte principal |
| `--text-muted` | `#A8A69E` | texte secondaire |
| `--accent` | `#E3BD76` | l'or du logo : focus, élément actif, accent rationné |
| `--accent-contrast` | `#0A0A0B` | texte sur l'or |
| `--gain` | `#34E3A0` | hausse, gain |
| `--loss` | `#FF6079` | baisse, perte |
| `--warning` | `#FF9F43` | alerte, zone orange |
| `--info` | `#5AA9FF` | information |
| `--gold` | `#F3DCAE` | détail précieux : logo, ligne fine ; jamais une couleur de marché |

### Couleurs — partie publique (valeurs remplacées par l'ADR-114, voir la dernière section)

| Token | Valeur |
|---|---|
| `--bg` | `#F7F7F4` (plâtre) |
| `--surface-1` | `#F1F1ED` (papier) |
| `--surface-2` | `#E4E5E0` (papier foncé) |
| `--border` | encre à 22 % (filet) |
| `--text` | `#070707` (encre) |
| `--text-muted` | `#5C5C56` |
| `--accent` | `#070707` (le bouton principal est à l'encre) |
| `--accent-text` | `#806014` (l'or, pour le texte d'accent) |
| `--gain` · `--loss` · `--warning` | `#0F8A6A` · `#D64545` · `#C76A12` |
| `--info` · `--info-text` | `#3D3D38` · `#070707` (aucun bleu : liens et informations à l'encre) |

### Variantes pour le texte : `--*-text` (ADR-004 §4, validé le 27/10/2026)

Les couleurs `--accent`, `--gain`, `--loss`, `--warning` et `--info` ci-dessus restent **inchangées** pour les graphiques, icônes, bordures, indicateurs et autres éléments visuels : elles atteignent 3:1, le seuil WCAG AA des éléments d'interface.
Dès qu'une de ces couleurs colore du **texte** (variation en %, statut, lien, message), on utilise sa variante `--*-text`, qui atteint **4,5:1** (WCAG AA, texte normal) sur `--bg`, `--surface-1` et `--surface-2`. En Tailwind : `text-gain-text`, jamais `text-gain`.

| Token | Application (sombre) | Partie publique (claire) | Contraste minimal en clair, sur le papier foncé |
|---|---|---|---|
| `--accent-text` | = `--accent` | `#806014` | 4,6:1 |
| `--gain-text` | = `--gain` | `#0B6E54` | 4,9:1 |
| `--loss-text` | = `--loss` | `#B42626` | 5,1:1 |
| `--warning-text` | = `--warning` | `#8F4C0C` | 5,2:1 |
| `--info-text` | = `--info` | `#070707` | 15,9:1 |

En thème sombre, les couleurs de base dépassent déjà 6:1 : les variantes leur sont identiques.

### Une seule palette gain / perte

La palette ci-dessus est la seule (décision du 28/10/2026). La couleur n'est **jamais** le seul signal : flèche ▲ ou ▼ et signe + ou − accompagnent toujours un gain ou une perte (NFR-02, WCAG 1.4.1).

### Séries de graphiques (palette Okabe-Ito, lisible par les daltoniens)

Thème clair : `#56B4E9` · `#E69F00` · `#009E73` · `#CC79A7` · `#0072B2` · `#D55E00` — 6 séries maximum par graphique.

**Échelle séquentielle** (cartes, classes ordonnées ; ADR-022 D7) : `--seq-1` à `--seq-7`, une seule teinte. Thème clair : `#E99F6D` · `#DC8748` · `#CE6E18` · `#B95B00` · `#A44700` · `#8C3800` · `#712C00` (du plus faible au plus fort). Thème sombre : `#824717` · `#9F5618` · `#BE6517` · `#D67B34` · `#E99355` · `#F8AE7B` · `#FFCAA5`. Validée au script : luminosité monotone, écarts ≥ 0,06, première classe à ≥ 2:1 du fond.

Thème sombre, **pas sombres** de la même palette (décision du 31/10/2026, ADR-019 D7) : `#3C9CD0` · `#C18503` · `#009E73` · `#C976A4` · `#0072B2` · `#D55E00`. Mêmes teintes, luminosité dans la bande lisible sur fond encre (OKLCH 0,48 à 0,67), contraste ≥ 3:1 sur `--bg`, `--surface-1` et `--surface-2` (vérifié par `tokens.test.ts` et le validateur de palettes). Les séries voisines les plus proches pour un daltonien (rose et vert) restent dans la bande « second encodage obligatoire » : chaque courbe a ses tirets, sa légende et son tableau de données.

Vérifier tous les contrastes texte/fond au niveau WCAG AA dans les deux thèmes.

### Typographie (ADR-054, ADR-064 ; auto-hébergée, licence OFL)

| Rôle | Police | Graisse |
|---|---|---|
| Titres, partout | **Bodoni Moda** (Didone, axe de taille optique) | 400 à 600 |
| Texte de la partie publique | **Bodoni Moda** | 400, 500 |

**Composition** (ADR-079, 14/11/2026) :
- titres équilibrés (`text-wrap: balance`) ;
- pas d'orphelin en fin de paragraphe (`text-wrap: pretty`) ;
- dans l'application, 75 signes au plus par ligne de texte courant ;
- une image réelle par page : dans l'application, en bande de 64 px de haut à droite de l'en-tête sur un grand écran (EXT-242, ADR-109 D17), en vignette sur téléphone ;
- les états vides prennent l'image de leur page.
| Texte de l'application | **Atkinson Hyperlegible Next** | 400, 500, 600 |
| Chiffres, prix, code | **Atkinson Hyperlegible Mono** avec `font-variant-numeric: tabular-nums` | 400, 500 |
| Trois moments de l'accueil | **Caveat Brush** | 400 |

Échelle : 12 · 14 · 16 · 20 · 24 · 32 · 44 px. Aucun texte en dessous de 12 px (EXT-87). Interlignes : 1,6 pour le texte courant (16 px), 1,5 à 1,55 pour 12 et 14 px, 1,45 à 1,3 pour 20 et 24 px, 1,2 et 1,12 pour les titres de 32 et 44 px. Approche des titres : −0,01 em (−0,02 em au plus aux grandes tailles).

**Échelle de densité de l'application connectée** (EXT-242, ADR-109 D16), définie une seule fois dans `styles/terminal.css` sous `[data-shell="terminal"]` ; la partie publique garde l'échelle ci-dessus :

| Élément | Jeton | Taille |
|---|---|---|
| Texte courant | `text-base` | 14 px |
| Tableaux | `text-sm`, `text-[0.8125rem]` | 13 à 14 px |
| Libellés secondaires | `text-xs` | 12 px au moins |
| Titre de page (H1) | `text-xl`, `text-page` | 24 px |
| Titre de section (H2) | `text-lg` | 18 px |
| Titre de carte (H3) | `text-h3` | 15 px |
| Chiffres clés | `text-2xl` | 24 px (28 px, `text-3xl`, pour un seul chiffre vedette par page) |
| Cours d'un instrument | `text-quote` | 32 px, une seule fois |
| Texte d'un champ | `text-input` | 16 px sur téléphone, 14 px dès 640 px |

Hauteurs et marges (`styles/global.css` pour le public, `terminal.css` pour l'application) : boutons `--control-sm` 32 px et `--control-md` 36 px pour l'action principale (40 et 44 px dans le public) ; champs `--field-height` 36 px ; cartes `--card-padding` 16 px, zones denses `--panel-padding` 12 px. Habillage fixe de 96 px au plus : bandeau NFR-10 sur une ligne de 24 px, barre du haut de 44 px, bande des cours de 28 px. En-tête de page de 80 px au plus (`AppPageHeader`) : la rubrique ou le fil d'Ariane, une ligne (icône de 20 px sans pastille, titre de 24 px, pastilles, actions et Dali à droite), puis la ligne d'objectif en 14 px.

Tailles d'affichage, **pages publiques seulement** (accueil et « Découvrir » ; ajoutées le 29/10/2026, ADR-015 D9), fluides (`clamp`) :
- titre principal : 56 à 136 px ;
- titres de chapitre : 36 à 72 px ;
- numéros de chapitre : 72 à 160 px, en contour ambré, décoratifs.

Mêmes polices, aucune nouvelle.

### Espacements, formes, grille

- Base 4 px : 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64.
- Rayons : partie publique 0 partout ; application 10 px (champs), 18 px (cartes), 20 px (fenêtres), boutons en pilule.
- Ombres minimales : la profondeur vient de la couleur des surfaces.
- Grille de 12 colonnes, gouttière 24 px. Barre latérale 216 px, repliable à 64 px (ADR-114).

---

## 4. Éléments signature

1. **Bandeau des cotations** (ticker) en haut : défile, se met en pause au survol, désactivé si `prefers-reduced-motion`.
2. **Horloge de séance** dans la barre du haut : une pastille (EXT-132) avec les places en séance (« 14/71 » sur « marchés ouverts ») et l'heure, toujours visibles ; à côté, le badge de provenance des données (Simulé / Rejeu / Réel différé, tel que le moteur le dit, jamais « temps réel » s'il ne l'est pas) ; un clic sur la pastille ouvre le détail (heure et jour, séance, mode expliqué, chaque place avec son état). Disposition de l'image 5 d'EXT-236-R2 (ADR-105 D2).
3. **Feu de risque** (RSK-01) : avant la confirmation d'un ordre, carte avec jauge 0–100, couleur verte / orange / rouge, 3 raisons en une ligne chacune, VaR et exposition « avant → après ». Si un ordre est bloqué : message clair + bouton « Pourquoi ? ».
4. **Bulle « C'est quoi ? »** (ⓘ) sur chaque indicateur et chaque terme financier : définition en une phrase et exemple chiffré, lus dans le **glossaire central** (un seul endroit, réutilisé par l'Académie), lien vers la leçon de l'Académie.
5. **Ligne « À retenir »** sous chaque graphique : une phrase calculée à partir des données. Exemple : « Votre portefeuille a perdu 3,2 % cette semaine, surtout à cause du pétrole. »
6. **Vue « Avant / Après »** côte à côte : post-trade (RSK-04) et stress tests (ST-RES-04).
7. **Carte d'explication IA** (`ExplainCard`) : phrase d'explication, graphique des contributions, niveau de confiance, bascule local / global.
8. **Flash des prix** : la cellule s'éclaire 300 ms en vert ou en rouge à chaque changement.
9. **Badges de données** : « Simulé », « Synthétique », « Réel différé » sur tout graphique ou tableau concerné.
10. **« La planète des marchés »** (pièce maîtresse, EXT-11, ajoutée le 29/10/2026) : en fond vivant de l'ouverture de la page d'accueil (décorative, refonte 2), en version interactive complète sur la page « Découvrir », et en version compacte en tête du tableau de bord. La Terre en projection Equal Earth (surfaces justes), terres de Natural Earth, graticule de 10° discret (la « grille de terminal ») ; la **nuit** avance avec le soleil, à la minute ; chaque **ville** d'une place de cotation s'**allume** d'une lueur ambrée (l'accent « signal ») à l'ouverture de sa place et s'éteint à sa clôture ; des **flux** discrets parcourent les arcs entre villes ouvertes. La forme dit l'état, pas seulement la couleur : pleine avec sa lueur (ouverte), anneau pointillé (pré-ouverture), creuse (fermée). La ville survolée, ou choisie au clavier dans la liste des villes, est détaillée à côté : chaque place, son heure locale, son état (badge sémantique habituel), son prochain changement dans l'heure de l'utilisateur, la variation du jour de son instrument repère (connectés seulement) et le lien vers ses instruments. Les marchés de gré à gré (Forex, emprunts d'État) n'ont pas de lieu : ils sont sous la carte. Alternative textuelle : le tableau des places. Le détail a la hauteur de la carte et défile : survoler ne déplace rien.
11. **Touche « finance »** (ajoutée le 29/10/2026, étape 2d) : une **grille de terminal** (quadrillage de 24 px, à peine visible, qui s'efface vers le bas) en haut de chaque écran, derrière le contenu, et derrière l'en-tête du tableau de bord ; des **mèches de bougies** grises comme squelette d'un graphique de prix pendant son chargement (sans chiffre ni axe : une forme, pas une donnée) ; une **lueur ambrée** au survol du bouton principal et autour d'une place ouverte ; les **chiffres en chasse fixe** (IBM Plex Mono), qui ne tremblent pas quand un prix change. Montrées sur `/design`, section « Touche finance ».
12. **Page « Découvrir »** (ajoutée le 29/10/2026 comme page d'accueil signature, ADR-015 ; devenue la page `/discover` à la refonte 2, ADR-022 D3 ; **page de contenu** depuis B2, ADR-022 D13 : un en-tête de page, pas d'appel à l'inscription ni de tableau en direct en tête, l'inscription en fin de récit) : « Comment fonctionne une salle de marché », un récit en chapitres numérotés (00 Ouverture à 07 Sous le capot ; « Sous le capot » porte aussi les licences des bibliothèques). Chaque chapitre a :
    - un grand numéro en contour ambré qui glisse en parallaxe ;
    - un titre révélé par masque ;
    - ce qu'il explique et sa ligne « À retenir » ;
    - une démonstration alimentée par l'API réelle, dans un cadre qui porte son alternative textuelle (« En mots »).

    Les démonstrations : la trajectoire du moteur dont les points arrivent un à un, avec sa formule (01) ; le chemin d'un ordre en quatre étapes (02) ; le feu de risque et la VaR recalculés quand on bouge les curseurs (03) ; le glossaire interrogeable (04) ; l'architecture où circule la cotation et le pouls mesuré par Prometheus (07). Les modules pas encore construits (05, 06) sont annoncés « à venir », sans aucun résultat. Ouverture : le nom, la question, l'inscription, un tableau « La salle, en ce moment » façon terminal, le sommaire, puis la planète qui prend toute sa place au défilement.

13. **Page d'accueil, portail de marché vivant** (refonte 2, 31/10/2026, ADR-022 ; épurée à la passe de design 3, 03/11/2026, ADR-029) : une ouverture en deux colonnes — à gauche le titre « La salle de marché, en direct. », une phrase avec les vrais chiffres de la plateforme et leur lien « source », « Commencer gratuitement » (le seul bouton coloré) et « Voir les marchés », « 0 €, sans carte bancaire » ; à droite la planète des marchés, nette, et sous elle l'état de la salle en direct (« Places ouvertes : 3 sur 30 · Chicago ferme à 23:00 »). Puis, chaque section ouverte par son titre et son chevron « › » vers la page complète, une phrase au plus :
    - **Résumé des marchés** : grand graphique de l'élément choisi (courbe remplie, ligne pointillée du départ de la période, sélecteur 1J · 1S · 1M · 1A · Tout) ; à côté, pour un visiteur, la liste « À suivre » de ce qu'il peut voir (indices simulés, taux officiels) et les cours réservés résumés en une ligne avec « Pourquoi ? » ; pour une personne connectée, les indices majeurs et la rangée de cartes (dinar, euro, or, pétrole, taux à 10 ans) ;
    - **Marchés** en onglets pilule (Actions, Devises, Matières premières, Obligations, Bourse de Tunis, Économie) : les cinq plus fortes hausses et les cinq plus fortes baisses, en deux listes classées côte à côte (rang, pastille, nom, courbe, cours, variation) ; les plus actifs et les plus volatils restent sur l'écran Marchés ;
    - **Stratégies** : un tableau, une ligne par stratégie de la bibliothèque (courbe de son backtest réel en base 100, rendement, Sharpe, baisse maximale, transactions), colonnes nommées une seule fois ;
    - **Économie** : deux cartes de même construction (titre, badge, phrase) : l'inflation dans le monde (échelle séquentielle, tableau des pays) et les trois prochaines publications du calendrier officiel ;
    - **Actualités** : six titres en grille de trois colonnes (quatre sur un téléphone), « il y a N minutes · éditeur », puis le titre ; filtrables par classe d'actifs.
    - Un visiteur ne voit aucun cours d'un fournisseur tiers : ces cours sont comptés, jamais chiffrés ni montrés vides (ADR-015 D2, ADR-022 D1, ADR-029 D3).
    - **Transparence** (ADR-029 D5) : chaque chiffre porte un petit lien « source », discret, au libellé accessible qui nomme sa source ; vers l'adresse officielle dans un nouvel onglet, ou vers la méthode sur la page « Sources et méthodologie » quand Floorlight le calcule.
    - **En-tête** (ADR-029 D1) : logo ; Marchés, Découvrir, Apprendre, Sources, À propos, chacun décrit au survol et au focus ; à droite le thème, « Se connecter » et « Commencer gratuitement ». **Pied de page** en colonnes : Marchés, Comprendre (dont « Sources et méthodologie »), Simulateur (compte gratuit), Floorlight ; l'avertissement NFR-10 et le lien « D'où viennent les données ».
    - Chaque pourcentage est signé, avec ▲ ou ▼ ; chaque chiffre en chasse fixe ; chaque symbole mène à sa fiche ; les pastilles sont des monogrammes générés, jamais des logos de marques.

14. **Page « Sources et méthodologie »** (`/sources`, ADR-029 D4) : ce que disent les badges (réel différé, statistique officielle, calculé, simulé, rejeu, synthétique), avec la raison des cours réservés ; les sources rangées par famille, chaque famille repliable (son nombre de sources et ses premiers noms dans le résumé ; la première ouverte en exemple ; ouverte par un lien qui la vise) et, ouverte, une ligne par source : nom et lien officiel (nouvel onglet), licence et date de relevé, ce qu'elle fournit, fréquence et retard ; enfin la méthode de chaque chiffre calculé par Floorlight, chacune avec son ancre, destination des liens « source ».

---

## 5. Carte des écrans

Barre latérale groupée, libellés en français simple :

| Groupe | Écran | Exigences principales |
|---|---|---|
| **Marchés** | Tableau de bord | UI-02, UI-03, UI-05, UI-08 |
| | Marchés (liste par classe d'actif dont les indices, délai de chaque cotation, recherche `Ctrl+K`, actualités filtrées par source, langue, classe et instrument) | UI-06, OBJ-02 |
| | Fiche actif (graphique, technique, fondamental, actualités, sentiment, prédiction IA) | UI-07, ANA-01, ANA-02, IA-PRD-01, IA-SNT-01 |
| | Trader (ticket d'ordre + feu de risque) | TRD-01, TRD-02, RSK-01 |
| **Mon argent virtuel** | Portefeuilles (positions ouvertes / fermées, performance, risque) | UI-03, UI-04, UI-05, RSK-02, RSK-03, RSK-04, IA-PRD-02 |
| | Historique des transactions | TRD-05 |
| **Laboratoire** | Stratégies & backtesting | ANA-03, ANA-04, ANA-05 |
| | Agent IA (configuration, journal des décisions, explications) | IA-AGT-* |
| | Mes analyses | UI-09 |
| **Apprendre** | Académie (parcours, leçons, exercices, quiz, scénarios, stratégies avancées, progression) · Suivi des apprenants (formateur, « Où en sont mes élèves ? » : chaque élève sous son pseudonyme, puis sa progression, ADR-027 D5) | FOR-*, ADM-03 |
| | Arène (concours, défis, classements, badges), deux onglets dans l'adresse (`?onglet=defis`) : « Concours », liste des concours (en cours, à venir, terminés) et « Comment se joue le classement » ; « Défis et badges », badges gagnés et une carte par défi (badge, progression, date de réussite) ; un concours (`/arena/competitions/{id}`) : ma participation, règles, classement ajusté au risque sur toute la largeur, en direct puis figé ; le formateur y écrit, modifie et archive les concours (ADR-026) | FOR-06 |
| **Risk Lab** (`ANALYST`, `ADMIN`) | Stress testing bancaire (banques, scénarios, modèles, résultats, questions XAI) | ST-*, XAI-ST-* |
| | Actuariat (tarification, marges, sinistralité, provisionnement) | ACT-* |
| **Administration** (`ADMIN`) | Utilisateurs & rôles · Données de marché & actualités · Contenus pédagogiques (formateur aussi ; parcours, liste des leçons avec état et quiz, éditeur d'une leçon en onglets Contenu, Quiz, Exercices, ADR-027) · Données IA · Modèles IA · Scénarios de marché · Scénarios de stress · Paramètres de simulation · Résultats · Statistiques (trois onglets dans l'adresse, `?onglet=` : vue d'ensemble, clients et performances, Arène : concours, inscriptions, défis réussis, ADR-026 D8) · Supervision · Journal d'audit | ADM-*, SEC-07 |

Pages publiques (ADR-029 D1), sans compte : accueil, Marchés (`/markets` : même adresse, deux vues ; un visiteur lit le catalogue et ses cours affichables, une personne connectée l'écran du simulateur), fiche publique d'un instrument (`/markets/{symbole}`), Découvrir, Apprendre (`/learn` : plan des parcours de l'Académie et glossaire interrogeable), Sources et méthodologie (`/sources`), À propos. Un écran qui demande un compte (ordre, portefeuille, stratégies, Arène, Risk Lab…) mène à la connexion, qui dit pourquoi en une phrase puis ramène à la page demandée.

Écrans hors barre latérale : connexion / inscription, profil (devise de référence, fuseau horaire, 2FA, export / suppression du compte ; aucun choix de thème, EXT-88), page `/design` (guide vivant du design system, utile en soutenance).

---

## 6. Règles des dashboards (lisibles par tout le monde)

1. **Une question par dashboard**, écrite comme titre : « Comment va mon portefeuille ? », « Cette banque résiste-t-elle au scénario ? ».
2. **Lecture du haut vers le bas** : 4 indicateurs clés maximum en haut, le graphique principal au centre, les détails en bas.
3. **Carte d'indicateur** (`KpiCard`) : libellé simple, valeur, variation (signe + flèche + couleur), période, bulle ⓘ.
4. **Chaque graphique** porte : titre, unité, période, source, badge de données, ligne « À retenir ». Légende directement sur les courbes quand c'est possible.
5. **Le bon graphique pour la bonne question** :
   - évolution dans le temps → ligne
   - prix → chandeliers
   - comparaison → barres horizontales triées
   - composition → barres empilées ou treemap (jamais de camembert à plus de 5 parts)
   - distribution (rendements, pertes) → histogramme
   - corrélations, scénarios × indicateurs → carte de chaleur
   - contributions XAI → waterfall ou barres divergentes
6. **Couleurs sémantiques identiques partout** (gain, perte, alerte, info). La couleur n'est jamais le seul signal.
7. **Tableaux** : chiffres alignés à droite en police mono, en-têtes fixes au défilement, tri, filtres, pagination, export CSV.
8. **Tous les états sont dessinés** : chargement (squelettes), vide (explication + action proposée), erreur (message humain + « Réessayer »), données anciennes (badge avec l'heure). **Rien ne bouge au chargement** (ADR-013 D9) : un squelette a la taille de ce qu'il remplace et n'est jamais plus large que son conteneur ; le cadre de l'application attend le profil ; les polices du premier écran, et elles seules, sont préchargées ; les autres sont en `font-display: optional` et ne remplacent jamais un texte déjà affiché (ADR-013 D9). Contrôlé sur chaque écran (`e2e/screens.spec.ts`).
9. **Filtres globaux** en haut à droite (période, portefeuille, devise), mémorisés.
10. **Zéro jargon non expliqué** : chaque terme financier affiché a sa bulle « C'est quoi ? », alimentée par le glossaire central.
11. **Interdits** : 3D, axes tronqués trompeurs (les barres partent de 0), plus de 6 séries sur un graphique.
12. **Tableau de bord vitrine** (UI-02, ajouté le 29/10/2026, ADR-013 D6 ; depuis le 12/11/2026, sa grille de widgets est l'onglet « Mes widgets », la première vue suit le §17) :
    - **en-tête** sur la grille de terminal : la valeur totale en grand, qui défile jusqu'au chiffre exact de l'API (compteur animé) ; la variation du jour en montant et en pourcentage, avec ▲ ou ▼ et la couleur sémantique, depuis la clôture de la veille ; la mini-courbe des 30 derniers jours ouvrés, qui se dessine ; l'heure, les places ouvertes et le mode des données ;
    - **widgets sur deux colonnes** : toute la ligne pour la planète, la performance, les positions, les transactions ; une demi-ligne pour la répartition, le risque, les alertes, les actualités. L'ordre est celui de l'utilisateur, sans réorganisation automatique. **Grille régulière** (refonte 2, ADR-022 D9) : deux demi-widgets consécutifs partagent une rangée et la même hauteur ; un demi-widget seul sur sa rangée prend toute la largeur (aucune carte écrasée, aucune case vide) ;
    - **effet verre** sur ce seul écran, avec les règles du §10 ;
    - **chaque widget** a pour titre la question à laquelle il répond (« Où est placé mon argent ? », « Quel risque est-ce que je prends ? »), sa ligne « À retenir », ses bulles « C'est quoi ? » et ses états chargement, vide et erreur ;
    - **risque** : le feu du portefeuille tel qu'il est (jauge avec le repère 60), ses trois raisons, la VaR avec son niveau de confiance et son horizon (« VaR 95 % à 1 jour ») ;
    - **positions en direct** : chaque dernier cours s'éclaire à son arrivée (flash du prix) ; valeur et P&L latent relus au serveur ;
    - **actualités des positions** : chaque titre montre les instruments détenus qu'il concerne.

---

## 7. Composants du design system (`shared/ui`)

`AppShell` · `Sidebar` · `TopBar` · `SiteFooter` · `GlassSurface` (tableau de bord, §10) · `AdminTable` · `ColumnPicker` · `FilterPanel` · `SidePanel` · `FilterPills` · `TogglePill` · `FilterChip` · `FilterCount` · `SectionTitle` (titre et chevron « › ») · `PillTabs` · `HorizontalScroller` · `ChangeValue` · `Monogram` · `Sparkline` (horloge de séance, recherche d'actif `Ctrl+K`, notifications, profil) · `TickerBand` · `PageHeader` (en-tête commun, EXT-87) · `PageDetails` (le complément derrière ⓘ) · `TrendIcon` · `RangeField` · `Formula` · `KpiCard` · `ChartCard` · `PriceChart` · `DataTable` · `OrderTicket` · `RiskLight` · `ExplainCard` · `InfoBubble` · `TakeawayLine` · `BeforeAfter` · `ScenarioEditor` (curseurs de chocs) · `ModelComparisonTable` · `JobProgress` · `ProgressRing` · `DataBadge` · `EmptyState` · `ErrorState` · `Skeleton` · `Toast` · `Modal` · `Tabs` · `Stepper` · `CommandPalette`.

Chaque composant est montré sur la page `/design` avec ses variantes, dans les deux thèmes.

### Homogénéité des écrans (ajoutée le 29/10/2026, étape C)

Relevée écran par écran sur les captures `docs/captures/design/avant-etape-bc/`, corrigée dans les composants partagés plutôt qu'écran par écran :

- **Une seule largeur** : le cadre de l'application (`AppShell`) fixe la largeur du contenu (72 rem, centrée). Chaque titre commence au même endroit ; un formulaire peut rester plus étroit (profil), aligné à gauche.
- **Un seul en-tête** (`PageHeader`) : le titre, une description de 48 rem au plus, les actions à droite, alignées sur la dernière ligne (sous le texte sur un petit écran).
- **Les actions d'une carte** (`Card`) restent à droite de son titre, même sous une longue description.
- **Une seule flèche de variation** (`TrendIcon`) : ▲ hausse, ▼ baisse, — stable (triangles depuis la refonte 2, ADR-022 D4), pour un prix, un portefeuille ou un indicateur ; une variation s'écrit avec `ChangeValue` (signe, triangle, couleur du texte, chasse fixe). Les flèches de tri des tableaux sont d'une autre nature et restent ↑ ↓.
- **Pourcentages d'un portefeuille à 2 décimales** partout (une variation de 0,02 % ne s'écrit plus 0,0 %).
- **Barres de filtres** : les champs sur une même ligne ; une aide longue passe sous la barre, toujours liée à son champ (`aria-describedby`).
- **Séance du tableau de bord** : « 6 bourses ouvertes sur 21 » puis « 48 instruments négociables maintenant sur 61 », comptés par le moteur (`GET /api/v1/market/session-summary`), avec la bulle « Bourse ouverte, instrument négociable ».
- **« Que se passe-t-il sur les marchés ? »** : pleine largeur, les places et leur état, les plus fortes variations et les derniers titres en direct, et un bouton « Plein écran » (API Fullscreen ; absent si le navigateur ne la connaît pas).
- **Barre de filtres d'une liste** (refonte 2, ADR-022 D10, écran Marchés en premier) :
  - **Disposition** : la recherche, puis le choix le plus fréquent en pilules (`FilterPills`) ou en commutateur, puis le bouton « Filtres » (B3, ADR-022 D14).
  - **Fenêtre « Filtres »** (`FiltersDialog`) : les autres filtres, les listes longues en listes déroulantes, les filtres oui / non en pilule à bascule (`TogglePill`), un choix multiple dans une longue liste en saisie semi-automatique (`MultiCombobox`). Le bouton qui l'ouvre dit combien sont choisis (« Filtres (2) ») ; la liste se met à jour derrière ; le bouton du bas dit combien de résultats on va voir (« Voir 12 instruments »).
  - **Comptes** : chaque option dit son nombre de résultats, compté avec les autres filtres choisis, dans une place réservée de cinq chiffres (`FilterCount`) pour que rien ne bouge.
  - **Filtres actifs** : en pastilles au-dessus de la liste, qui se retirent d'un clic, puis « Tout effacer » (`ActiveFilterChips`).
  - **Adresse** : les filtres y sont gardés, un lien les partage.
  - **Écran large** : la barre est collante.
  - **Lecteurs d'écran** : le nom d'une option dit son nombre en toutes lettres (« Actions, 956 résultats »).
- **Fil d'actualités** :
  - groupé par jour (« Aujourd'hui », « Hier », « jeudi 29/10/2026 »), dans le fuseau du lecteur ;
  - recherche dans les titres et période (24 h, 7 jours, 30 jours) ;
  - chaque titre mène aux fiches des instruments qu'il cite ;
  - « Voir plus de titres ».
- **Barre du haut sur téléphone** (ADR-022 D12, ADR-105 D2) : rien ne se chevauche de 320 à 1 920 px. Les libellés apparaissent selon la place réellement laissée par la barre latérale (requêtes de conteneur) : la page courante dès 704 px de barre, la rubrique en plus dès 1 120 px ; « Passer un ordre » en toutes lettres dès 736 px (« Ordre » et son icône en dessous) ; la pastille de séance complète dès 832 px (le point et l'heure en dessous) ; nom et rôle du compte dès 1 296 px ; « Demander à Dali » dès 1 408 px. Sous 1 280 px de fenêtre, la recherche en loupe encadrée ; sur un téléphone, dans le dock. La provenance des données est toujours écrite (« Différé » sous 360 px). Ce qui devient icône garde son nom pour les lecteurs d'écran.
- **Tableaux d'administration** (refonte 2, ADR-022 D11 : comptes, journal d'audit, données de marché) :
  - **Barre** : la recherche globale à gauche ; à droite « Vues », « Colonnes » et « Exporter en CSV » ;
  - **Filtres** : dans la fenêtre « Filtres » pour les données de marché (B3, ADR-022 D14) ; repliés derrière « Filtres avancés » (`FilterPanel`) pour les comptes et le journal ; filtres actifs en pastilles dessous ; un tableau filtré dans le navigateur dit combien de lignes il montre (« 12 flux affichés sur 74 ») ;
  - **Actions d'une ligne** : sur une seule ligne ;
  - **Tableau** (`AdminTable`) : en-têtes collants, tri par le serveur sur les colonnes qui le permettent (`aria-sort`), la première cellule ouvre le détail ;
  - **Détail** dans un panneau latéral (`SidePanel`), jamais une nouvelle page : la liste garde ses filtres.
- **Formulaire long** (backtest, B3, ADR-022 D14) :
  - des sections numérotées et repliables (`CollapsibleSection`), qui résument leur contenu une fois repliées ; deux colonnes sur un grand écran ;
  - une erreur rouvre la section qui la contient ;
  - des préréglages qui remplissent tout le formulaire d'un clic ;
  - le bouton qui lance reste visible en bas de l'écran, avec le résumé de ce qui sera lancé.
- **Leçon de l'Académie** (Phase 6, ADR-023) : sa place (parcours, « leçon 7 sur 8 », durée), le titre et le résumé ; « À la fin de cette leçon, vous saurez » ; les sections ; l'exemple chiffré dans un encadré aux étapes numérotées ; « À retenir » ; le schéma interactif ; « Essayer dans le simulateur » en bouton principal ; les mots de la leçon avec leur bulle ; la leçon précédente et la suivante.
- **Scénarios de marché** (Phase 6, ADR-025) : une carte par scénario (titre, ce qui attend l'élève, objectif, durée, capital, épisode réel), « Jouer » ; « Mes parties » à reprendre ou à revoir. La partie : titre et objectif, badge « Simulé » ; le débriefing en tête quand elle est finie ; la séance et la valeur face à l'investisseur passif, « Jouer la séance suivante » et « Jouer 5 séances » ; les nouvelles (la plus récente en haut, rien de l'avenir) et le formulaire d'ordre (actif, sens, quantité, ordres en attente) côte à côte ; le portefeuille ; les deux graphiques (valeur contre passif, cours base 100) ; les exécutions.
- **Administration › Scénarios de marché** (ADM-10, ADR-025 D6) : recherche, tableau (scénario et code, objectif en clair, séances, parties, état, modification), « Nouveau scénario » à partir d'un existant ; l'éditeur en fenêtre large, par blocs (identité, récit, portefeuille et objectif, phases avec un sous-bloc par phase et une ligne par actif) ; refus du serveur en tête du formulaire.
- **Stratégies avancées** (Phase 6, ADR-024) : réglages en deux colonnes (action, stratégie et son but en une phrase, échéance, nombre d'actions ; prix d'exercice en part du cours, volatilité et taux à remplacer par une case à cocher), puis quatre chiffres clés (mise en place, perte et gain maximaux, seuils de rentabilité), le diagramme de gain et de perte (à l'échéance en trait plein, « si le cours bougeait aujourd'hui » en tirets, « À retenir », tableau des points), les jambes et leurs sensibilités sur toute la largeur (sept colonnes de chiffres), les données du modèle avec leurs badges et leurs sources. Pendant un recalcul, le résultat précédent reste lisible, sans atténuation (contraste), et une mention dit « Calcul en cours… ». Trois onglets gardés dans l'adresse : Options, Couverture (deux instruments et un montant ; ratio, unités à vendre, variance retirée hors échantillon, courbes de la position seule et couverte, risque avec et sans couverture, méthode), Trading de paires (formulaire, progression du calcul long, puis la paire contre l'achat-conservation, l'écart réduit et ses seuils, mesures, exécutions, modèle). Un historique synthétique est signalé en tête du résultat, avant tout chiffre.
- **Schéma interactif** (ADR-023 D4) :
  - les curseurs à gauche, chacun avec sa valeur écrite et annoncée en mots ; le dessin et les résultats à droite (dessous sur un téléphone) ;
  - chaque nombre du dessin est aussi écrit dans les résultats ; un gain ou une perte est signé et coloré, jamais la couleur seule ; une phrase s'écrit dans la police du texte, un nombre en chasse fixe ;
  - « Revenir à l'exemple » remet les valeurs de la leçon ; une série d'illustration porte le badge « Synthétique ».
- **Quiz** (FOR-08, ADR-023 D8) : une question par groupe de boutons radio (légende = l'énoncé), toutes les réponses demandées avant l'envoi ; la correction dit le score et le seuil, puis, pour chaque question, « Juste » ou « Faux » en mots, la réponse choisie, la bonne et son explication ; « Recommencer » remet le quiz à zéro.
- **Exercice pratique** (FOR-03, ADR-023 D11) : la consigne, son état écrit (« À faire », « Réussi »), un lien vers l'écran où le faire et « Vérifier mon exercice » ; la correction s'affiche sous la carte (`role="status"`), en phrase complète : ce qui a été trouvé ou ce qu'il reste à faire.
- **Progression** (FOR-07) : une barre par parcours (`progressbar`, « 3 leçons validées sur 8 » lu en entier) ; l'état de chaque leçon écrit en mots (« À lire », « Lue », « Validée »), pas seulement en icône.
- **Liste de cartes cliquables** (parcours, fiches) : le titre est le lien, étendu à toute la carte ; le nom du lien reste court, le reste de la carte le décrit.
- **Écran de réglages** (paramètres de simulation, ADR-022 D11) :
  - un onglet par thème, l'onglet ouvert dans l'adresse ; l'état en vigueur reste au-dessus des onglets ;
  - chaque champ : son explication en une phrase, ses bornes et sa valeur par défaut dans l'aide, puis la ligne « Effet : … » recalculée à chaque frappe ;
  - « Réinitialiser » (bouton discret) remet les valeurs par défaut dans le formulaire ; « Appliquer » montre la liste des changements (« avant → après ») et seul « Confirmer » enregistre ;
  - un réglage écarté de sa valeur par défaut est signalé « réglé » dans le tableau ;
  - l'historique se lit dans le journal d'audit, dans l'unité de l'écran.

---

## 8. Accessibilité et mouvement

- WCAG 2.2 AA ; navigation complète au clavier ; focus visible (anneau ambre) ; libellés ARIA sur les icônes et graphiques.
- Zones cliquables d'au moins 40 × 40 px dans la partie publique ; dans l'application, 32 px de haut pour un bouton et 24 × 24 px au moins pour toute cible (WCAG 2.5.8, EXT-242).
- `prefers-reduced-motion` respecté : pas de défilement, de flash ni de déplacement ; un fondu court seulement (§8 bis).
- Animations courtes (120, 220 ou 420 ms, §8 bis), uniquement pour aider à comprendre un changement.

## 8 bis. Mouvement (ajouté le 29/10/2026)

Un seul système de mouvement, réutilisé partout. **En cas de conflit, la lisibilité gagne** : une animation qui gêne la lecture ou les performances est simplifiée.

### Tokens (`styles/tokens.css`, mêmes valeurs dans `shared/ui/motion/motion-tokens.ts`, vérifiées par un test)

| Token | Valeur | Usage |
|---|---|---|
| `--duration-fast` | 120 ms | survol, pression d'un bouton, focus |
| `--duration-standard` | 220 ms | apparition d'un élément, changement d'état, notification |
| `--duration-ample` | 420 ms | transition de page (élément partagé), graphique qui se dessine, compteur |
| `--ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | mouvement dans l'écran |
| `--ease-enter` | `cubic-bezier(0, 0, 0.2, 1)` | ce qui arrive : décélère |
| `--ease-exit` | `cubic-bezier(0.4, 0, 1, 1)` | ce qui part : accélère |
| `--ease-emphasized` | `cubic-bezier(0.3, 0, 0, 1)` | pièce maîtresse, révélation d'un graphique |
| `--stagger-step` | 40 ms | décalage entre deux éléments d'une cascade |
| `--reduced-fade` | 120 ms | fondu qui remplace tout mouvement avec `prefers-reduced-motion` |

### Composants partagés (`shared/ui/motion`)

| Composant | Ce qu'il fait |
|---|---|
| `MotionProvider` | charge Motion (version légère) une fois pour toute l'application et applique la préférence de l'utilisateur |
| `Reveal` | apparition d'un bloc : fondu et montée de 8 px, sans changer sa place |
| `Stagger` · `StaggerItem` | cascade : les éléments d'une liste apparaissent l'un après l'autre |
| `AnimatedNumber` | compteur : les chiffres défilent vers la nouvelle valeur ; la dernière image est la valeur exacte de l'API, seule lue par les lecteurs d'écran |
| `PriceFlash` | flash d'un prix (élément signature 8) |
| `ChartReveal` | un graphique se dessine de gauche à droite à son apparition, sa place réservée d'avance |
| `MaskReveal` | pages publiques : les mots d'un titre montent de derrière leur ligne, l'un après l'autre ; lus une seule fois par les lecteurs d'écran |
| `Parallax` | page d'accueil : un élément glisse un peu moins vite que la page (quelques dizaines de pixels) |
| `ScrollZoom` | page d'accueil : un élément passe de 92 % à 100 % de sa taille en montant jusqu'au milieu de l'écran |

### Règles

- **Transitions de page** : composant `<ViewTransition>` de React autour du contenu de la page (React Router change de page dans une transition React). Seul le contenu passe en fondu, la barre latérale et la barre du haut restent immobiles. **Élément partagé** : le nom d'un instrument dans l'écran Marchés glisse jusqu'au titre de sa fiche. Un navigateur sans View Transitions change de page sans transition, sans rien perdre.
- **Micro-interactions** : bouton qui s'enfonce à 98 % à la pression ; notification qui arrive de la droite ; icône d'un ordre validé qui apparaît d'un coup sec ; alerte entourée deux fois d'un halo ambre ; squelettes de chargement balayés d'un reflet ; flash des prix.
- **Graphiques** : ils se dessinent à l'apparition (`ChartReveal`) et suivent chaque nouvelle donnée en direct.
- **Aucun saut de mise en page** : une animation ne change jamais la place d'un élément (transformations et opacité seulement) ; un squelette a la taille du contenu qu'il annonce.
- **Aucune animation ne retarde une action** : un bouton répond au clic, une page change aussitôt ; 60 images par seconde visées (le compteur ne redessine pas React à chaque image).
- **Défilement doux** (Lenis) sur la page « Découvrir » seulement (le portail de l'accueil a des rangées qui défilent horizontalement) : la molette glisse au lieu de sauter. Le clavier, la barre de défilement et les ancres restent ceux du navigateur, pour que le focus suive un lien du sommaire.
- **Une valeur qui change ne déplace rien** : largeur fixe et texte calé à gauche (un texte aligné à droite qui change de longueur compte comme un décalage).
- **Moins d'animations** (`prefers-reduced-motion`) : plus aucun déplacement, reflet ni défilement, ni défilement doux, parallaxe, zoom ou morphing ; les apparitions et les transitions deviennent un fondu de 120 ms.
- **Vérifié par des tests** : tokens CSS et TypeScript identiques ; composants (valeur finale exacte, lecteurs d'écran, préférence réduite) ; dans un vrai navigateur, préférence réduite, transitions de vue, aucune tâche longue de plus de 50 ms ni aucun décalage de mise en page pendant les animations.
- **Défilement dans l'application** (ADR-079, 14/11/2026) :
  - un seul gestionnaire de défilement, Motion (`useScroll`), et des observateurs d'intersection pour ce qui apparaît ;
  - **rien de ce qui est à l'écran à l'ouverture ne bouge**. Seules les sections qui commencent sous le premier écran montent de 16 px en apparaissant, et les indicateurs sous le premier écran comptent jusqu'à leur valeur ;
  - barre de progression en or sur les pages de plus de deux écrans ;
  - navigation de section collée (`SectionNav`) sur les pages longues ;
  - parallaxe de 24 px au plus sur l'image du bandeau de page.

---

## 9. Textes de l'interface

**Règle n° 1 (EXT-87, 12/11/2026) : peu de texte, jamais serré.** En-tête identique sur chaque page : un titre de 2 à 4 mots, une ligne « à quoi sert cette page » de 12 mots au plus, 3 actions au plus. Dans l'application, aucun paragraphe visible : libellés de 3 mots au plus, phrases de 15 mots au plus, 120 mots au plus au premier écran (hors tableaux) ; le reste derrière ⓘ, « Comment c'est calculé » ou un volet. Le chiffre ou le graphique qui répond à la question de la page vient en premier. 16 px au moins entre deux blocs de texte, interligne de 1,4 au moins, aucun texte sous 12 px. Vérifié sur chaque route, à 1 440, 768 et 390 px (`e2e/text-density.spec.ts` pour les pages publiques, `e2e/text-density-app.spec.ts` pour toutes celles de l'application ; ADR-064 D5, ADR-065 D5). Une description de carte de plus de 12 mots passe derrière ⓘ ; une ligne « À retenir » trop longue garde visible sa première proposition, la réponse en tête.

- Vouvoiement, phrases courtes, vocabulaire simple.
- Boutons = verbe d'action : « Passer l'ordre », « Lancer le stress test », « Comparer les modèles ».
- Messages d'erreur = ce qui s'est passé + ce qu'il faut faire : « Liquidités insuffisantes : il vous manque 1 250,00 USD. Réduisez la quantité ou vendez une position. »
- Chiffres au format `fr-FR`, devise toujours écrite.

---

## 10. Interdits « anti-template »

- Dégradés violet / bleu génériques, effet verre hors du tableau de bord, ombres lourdes.
- **Effet verre autorisé sur le tableau de bord seulement** (refonte 2, ADR-022 D9), avec ces règles :
  - **cartes translucides** :
    - fond `--glass-fill` (surface 1 à 76 % en sombre, 70 % en clair) ;
    - flou d'arrière-plan de 16 px ;
    - fine bordure lumineuse `--glass-border` et liseré haut `--glass-highlight` ;
    - ombre légère `--glass-shadow`.

    Classe `surface-glass`, adoptée par `Card` dans une `GlassSurface`.
  - **fond doux en dégradé** aux couleurs de Floorlight (`dashboard-backdrop` : halos signal ambre, info et gain), jamais violet ;
  - **contraste WCAG AA vérifié sur chaque carte dans les deux thèmes** : texte ≥ 4,5:1, éléments d'interface ≥ 3:1, mesurés au pire endroit (carte posée sur le halo le plus fort), par un test (`tokens.test.ts`) ;
  - **repli opaque** (surface 1, sans flou) si le navigateur ne connaît pas `backdrop-filter` ou si l'utilisateur préfère moins de transparence (`prefers-reduced-transparency`) ;
  - **si la lisibilité souffre, le verre devient plus opaque**, jamais l'inverse.
- Emojis à la place d'icônes (utiliser Lucide).
- Cartes toutes identiques sans hiérarchie.
- Lorem ipsum, texte gris sur fond gris.
- Plus de 2 polices + la police mono.
- Copier l'identité visuelle d'une marque existante.

---

## 11. Boucle de design : grille de relecture (règle d'or 18, ajoutée le 03/11/2026)

Chaque écran construit ou modifié est ouvert dans le navigateur (serveur MCP Playwright), **dans son thème, clair partout** (ADR-114), à **1 440, 768 et 390 px**, puis relu point par point. Une remarque se corrige, puis l'écran est relu de nouveau, jusqu'à ce que plus rien ne reste à améliorer. Les écrans majeurs (accueil, tableau de bord, marchés, trader, portefeuille) sont aussi relus par un sous-agent « critique de design » qui ne voit que les captures et cette grille.

| Critère | Ce que l'on vérifie | Signe d'un défaut |
|---|---|---|
| **Hiérarchie** | Une seule chose domine l'écran ; le regard va du titre à l'information principale, puis aux détails (§6.2). | Deux blocs de même poids se disputent l'attention ; un détail plus gros que l'essentiel. |
| **Alignement** | Tout commence sur les colonnes de la grille de 12 ; les titres de section au même bord ; les chiffres alignés à droite dans les tableaux. | Un bloc décalé de quelques pixels ; un texte centré au milieu d'un écran aligné à gauche. |
| **Espacements** | Échelle de 4 px seulement ; même écart entre sections d'une page (96 px sur grand écran, 64 px sur téléphone), même écart dans une carte (24 px). | Écarts différents entre sections sœurs ; carte serrée à côté d'une carte aérée. |
| **Typographie** | Rôles du §3 ; titres en Bodoni Moda ; chiffres en Atkinson Hyperlegible Mono à chasse fixe ; lignes de 80 caractères au plus ; aucun texte sous 12 px ; les petites capitales espacées sont réservées aux bandeaux de l'accueil (demandes du 12/11/2026 ; la barre latérale est revenue aux minuscules le 17/11/2026, EXT-133) ; ailleurs, une étiquette s'écrit en minuscules. | Capitales espacées au-dessus d'un titre ; paragraphe sur toute la largeur ; trois tailles proches dans une même carte. |
| **Couleurs** | Un seul accent, l'or du logo, pour l'élément actif et les détails ; dans l'application, un seul bouton principal (blanc, en pilule) par écran ; le vert et le rouge sont réservés aux gains, aux pertes et aux états de succès ou d'erreur, jamais à un choix (acheter, vendre) ni à l'état d'une place ; gain et perte avec signe et triangle ; contrastes AA dans le thème de l'espace. | Deux boutons colorés côte à côte ; une couleur seule pour dire un sens ; un texte gris sur gris. |
| **Cohérence** | Mêmes composants que les autres écrans (`PageHeader`, `Card`, `DataTable`, `ChangeValue`, `DataBadge`, `InfoBubble`) ; mêmes libellés pour les mêmes actions. | Un bouton maison à côté du composant partagé ; « Valider » ici, « Enregistrer » là pour la même action. |
| **États** | Chargement (squelette à la taille du contenu), vide (explication et action), erreur (message humain, « Réessayer »), donnée ancienne (badge et heure). | Écran blanc, texte « undefined », squelette plus haut que le contenu qui arrive. |
| **Animations** | Une seule mise en scène par page ; chaque animation aide à comprendre un changement ; trace `chrome-devtools` : aucune image perdue, aucune tâche longue de plus de 50 ms, aucun décalage (§8 bis). | Fondus d'apparition sur chaque section ; animation qui retarde un clic. |
| **Lisibilité des chiffres** | Chasse fixe, séparateurs `fr-FR`, devise ou unité toujours écrite, signe et triangle pour une variation, même nombre de décimales dans une colonne. | Des chiffres qui tremblent quand ils changent ; « 0,0 % » pour un portefeuille. |
| **Défilement et densité** | L'essentiel tient dans le premier écran ; chaque section justifie sa place ; les filtres sont compacts (§7). | Une page qui oblige à défiler pour trouver l'action principale ; une rangée de cartes presque vides. |
| **Transparence** | Chaque chiffre, fait ou affirmation porte son origine : un lien discret « source » vers le site d'origine (nouvel onglet, nom de la source dans le libellé accessible). Sur l'accueil, une fiche au survol, au focus et au toucher donne la source, ses dates et, pour un chiffre calculé, la méthode en une phrase (ADR-033 D4). Ailleurs, le lien peut mener à la méthode sur la page « Sources et méthodologie ». Données simulées et synthétiques badgées. | Un chiffre sans origine ; une adresse complète affichée en clair. |
| **Accessibilité** | Clavier complet, focus visible, cibles de 40 px, bulle « C'est quoi ? » sur chaque terme technique, `prefers-reduced-motion` respecté, console sans erreur ni avertissement. | Un bouton icône sans nom ; un terme financier sans explication. |

## 12. Passe de design 3 (03/11/2026)

### Critique de départ (captures `docs/captures/design/passe-3/avant/`)

Page d'accueil à 1 440 px, sombre : **6 916 px de haut**.

- La planète, pièce maîtresse, est presque effacée par le dégradé du fond : la chose la plus caractéristique de la salle de marché ne se voit pas.
- Des étiquettes en capitales espacées au-dessus du titre, dans le calendrier et dans le pied de page : un tic de modèle, pas une information.
- Les trois grands chiffres (instruments, places, sources) sous le titre suivent le schéma par défaut « grand nombre, petit libellé », sans origine.
- « Indices majeurs » : 9 lignes sur 10 disent « Réservé aux inscrits » ; la rangée des indicateurs, 4 cartes sur 6. Beaucoup de place pour ne rien montrer.
- « Marchés » : quatre rangées de cartes qui défilent de côté (hausses, baisses, plus actifs, souvent vide, plus volatils), puis deux lignes d'explication.
- « Économie » : la carte de l'inflation laisse un grand vide sous elle ; les sources s'écrivent en longues phrases.
- « Apprendre en pratiquant » répète ce que la page « Découvrir » et l'Académie font mieux.
- Pied de page : la liste de 20 sources officielles, longue et sans explication.

### Plan

- **Tokens inchangés** (§3) : fond encre `#0A0E14`, surface `#11161F`, accent signal `#F2B544`, gain `#2BD4A4`, perte `#FF6B6B` ; thème clair sur papier chaud `#F7F5F0`. Bricolage Grotesque, IBM Plex Sans, IBM Plex Mono. Rien n'est ajouté : la passe épure.
- **Une seule audace par page.** Accueil : la planète des marchés, nette, à droite du titre, avec en dessous l'état de la salle en direct (places ouvertes, prochaine ouverture), calculé sur l'heure publiée de chaque place ; tout le reste se tait.
- **Une section = un titre court, une phrase au plus, une démonstration vivante.** Le titre mène à la page complète (chevron « › »).
- **On ne montre que ce qu'un visiteur peut voir** : les instruments réservés se résument en une ligne (« 9 indices réservés aux inscrits, pourquoi ? »), au lieu d'une ligne chacun.
- **Chaque chiffre porte son origine** : lien « source » (§11, Transparence).
- **Moins de défilement** : sur l'accueil, les quatre rangées de « Marchés » deviennent deux listes côte à côte (hausses, baisses) ; « Apprendre en pratiquant » est retiré ; les sources quittent le pied de page pour la page « Sources et méthodologie ». Cible : moins de 4 500 px à 1 440 px.
- **Navigation publique** (ADR-029) : Marchés, Découvrir, Apprendre, Sources, À propos, chacun avec une courte description au survol et au focus ; à droite le thème, « Se connecter » et un seul bouton coloré, « Commencer gratuitement ».

Revue du plan face aux choix par défaut : le titre géant et le bandeau de chiffres sous lui sont le schéma de toute page d'accueil ; ils sont remplacés par l'état de la salle en direct, propre à ce sujet. Les capitales espacées et les cartes identiques en rangées sont retirées. La planète reste l'unique effet.

### Résultat : accueil et Sources et méthodologie (03/11/2026)

Mesuré à 1 440 px, dans les deux thèmes (captures `docs/captures/design/passe-3/`) :

| Page | Avant | Après |
|---|---|---|
| Accueil | 6 916 px | 4 859 px (−30 %) |
| Sources et méthodologie | 9 938 px (toutes les sources dépliées) | 3 541 px (−64 %) |

La cible de 4 500 px pour l'accueil est manquée de 359 px : chaque section restante porte une démonstration vivante (résumé, classements, stratégies, économie, actualités) ; la réduire davantage enlèverait de l'information, pas du vide. Les 127 px repris après la critique viennent des descriptions des stratégies, sur deux lignes au lieu d'être coupées au milieu d'un mot.

- **Accueil** : la planète nette à droite du titre et l'état de la salle sous elle ; « À suivre » au lieu de neuf lignes vides ; deux listes classées au lieu de quatre rangées de cartes ; un tableau des stratégies aux colonnes alignées ; deux cartes d'économie de même construction (même en-tête, même badge) ; six titres d'actualité ; « Apprendre en pratiquant » retiré ; les capitales espacées du calendrier passées en casse de phrase. À 768 px, la courbe des classements s'efface pour laisser le nom lisible ; à 390 px, rien ne déborde.
- **Cartes** (`Card`, partout dans l'application) : le badge ou les actions restent sur la ligne du titre ; la description prend toute la largeur dessous, au lieu d'une colonne étroite à côté du badge.
- **Mouvement** : trace `chrome-devtools` de l'ouverture sur la version de production : aucune tâche longue au-delà de 50 ms, aucun décalage de mise en page (deux corrigés : le lien « source » sous la planète, déplacé contre le décompte, et la largeur du nombre de places, réservée) ; l'animation du titre tourne sur le compositeur, sans image perdue ; deux images seulement partiellement présentées à l'arrivée des données (mise à jour du fil principal, 27 ms).

**Critique de design de l'accueil** (sous-agent qui ne voit que les captures et la grille, 03/11/2026). Remarques retenues et corrigées :

- la planète, seule audace, se lisait mal : terres plus contrastées dans les deux thèmes (`--planet-land`), villes 1,7 fois plus grandes dans la version compacte ; sur tablette, sa largeur est bornée ;
- décimales différentes dans une même colonne (9,7800 à côté de 10,53) : deux décimales toujours, jusqu'à quatre sous 10 quand elles comptent (9,78 · 1,0842) ;
- vingt icônes de badge, une par ligne des classements : quand tous les cours classés ont la même nature, un seul badge écrit (« Simulé », « Synthétique ») sous les deux listes ; badges écrits aussi sur le grand graphique ;
- deux styles de filtre : les actualités prennent les mêmes pilules que les autres filtres ;
- liens secondaires : un seul chevron « › » ; le compte à rebours du calendrier en texte secondaire, l'ambre restant celui des actions ;
- descriptions des stratégies coupées en plein mot : deux lignes, masquées sur un téléphone ;
- écart sous l'ouverture plus grand qu'entre les sections : égalisé ; unités des cours à 12 px ; pied de page en quatre colonnes sur tablette.

Remarques non retenues : raccourcir les licences de la section « Économie » (règle d'or 6 et attribution CC BY : la licence et la date restent à côté de la donnée) ; titres d'actualité mal reliés à un instrument (défaut de données du rapprochement titres-instruments, noté au journal).

### Résultat : tableau de bord (04/11/2026)

Client de démonstration avec quatre positions (une par classe d'actifs), 1 440 px : 5 149 → 5 223 px (le gain est dans l'ordre et la clarté, pas dans la hauteur : les positions arrivent juste sous la planète) ; 390 px : 12 107 → 11 153 px. Avant la correction du bandeau des cotations, la capture pleine page d'un écran connecté mesurait 30 591 px de large (voir le journal).

**Critique de design du tableau de bord** (sous-agent, captures et grille seulement). Remarques retenues et corrigées :

- l'en-tête se contredisait (« 99 984,66 USD, −14,34 USD » pour un départ à 100 000,00) : la variation part désormais de la valeur en direct (`liveChangeOf`, calcul en centimes, test calculé à la main) ;
- l'en-tête répétait l'heure, les places ouvertes et le mode des données de la barre du haut : il garde la valeur, la variation, la mini-courbe et le lien ;
- les positions arrivaient 3 000 px sous le titre « Comment va mon portefeuille ? » : nouvelle disposition par défaut d'un trader, la planète en tête (EXT-11 l'exige), puis positions, répartition et risque, performance, alertes et actualités des positions, transactions ; « Marchés en direct » ferme la page. Une disposition déjà personnalisée est gardée ;
- pertes sans flèche (P&L en gris, P&L des positions en rouge seul) : signe, flèche et couleur partout ;
- états vides de widget de 200 px chacun : variante compacte d'`EmptyState` sur une ligne ;
- capitales espacées (« PLACES ») : casse de phrase ; barres de répartition en ambre : première couleur de série ; libellé puis montant toujours l'un sous l'autre ;
- montants des dernières transactions à une décimale (« 5 596,6 USD ») et « 1056 » sans séparateur : deux décimales et séparateur fr-FR (tests qui le reproduisaient d'abord) ;
- sur téléphone, le détail de la ville choisie s'étirait sur 1 500 px : borné et défilant, comme sur grand écran.

Non retenues, avec la raison : navigation en bas de l'écran sous 768 px et positions en cartes empilées (refonte du cadre de l'application, à décider avec toi) ; espace insécable avant « ? » dans les titres (change le nom accessible de chaque titre et des dizaines de tests : à faire en une passe dédiée) ; textes des licences qui citent des identifiants internes (« ADR-010 », « task data:download ») : à reformuler dans une migration de market-engine, noté au journal ; cartes d'une rangée de même hauteur, même quand l'une est vide (décision de la tranche 2c).

## 13. Accueil premium (05/11/2026, ADR-033)

- **Premier écran :** port de Hong Kong de nuit, en boucle permanente, titre à gauche sur le ciel, chiffre des instruments cotés et état des places. De nuit dans les deux thèmes ; une aube colorée le relie au thème choisi. Le plancher de lumière a été retiré à la validation.
- **Sections :** une composition différente chacune, titre court, une phrase utile au plus, pas d'étiquette au-dessus du titre.
- **Sources :** `SourceHint` et `SourceCard` (`shared/ui`). Le texte « source » n'apparaît que dans la fiche ; un chiffre sans fiche est un défaut.
- **Logo :** `BrandMark` (le F en dalles) et `Logotype`.
- **Bandes :** `.home-band-indigo`, `.home-band-petrol`, `.home-band-plum`.

---

## 14. Valeurs de marché : quatre catégories (05/11/2026, ADR-034)

Aucune valeur de marché n'est inventée, estimée en silence ou approximée (CLAUDE.md, règle d'or 19). Chaque valeur affichée porte sa catégorie.

| Catégorie | Badge | Ce que l'écran dit |
|---|---|---|
| Officielle | « Statistique officielle », « Comptes publiés » | l'institution, le lien, la date |
| Cotation différée | « Réel différé » | le fournisseur, l'heure, le retard, le lien officiel de la place |
| Calculée | « Calculé » | la donnée de départ, sa source, sa date, la méthode |
| Simulée | « Simulé », « Synthétique », « Rejeu », « Démonstration » | jamais présentée comme réelle ; la raison quand l'instrument devrait être réel |

**Où l'indiquer :**

- Le badge de la barre du haut vaut pour tout l'écran. Une valeur d'une autre catégorie porte sa propre marque (`QuoteSourceMark`, `OverviewBadge`).
- Une liste homogène porte un seul badge ; une liste mêlée en porte un par ligne.
- Le détail (lien, date, méthode) tient dans une fiche au survol (`SourceHint`) ou dans la fiche de l'instrument, jamais dans un pavé.
- Tout composant qui affiche `LivePrice` affiche aussi l'origine du cours : un test le vérifie (`src/test/market-value-labels.test.ts`).

---

## 15. Tableau de bord « verre intelligent » (06/11/2026, ADR-036)

- **En haut, ce qui compte maintenant :** la valeur du portefeuille à gauche, le résumé à droite. Chaque ligne donne le fait, en chiffres, une phrase, puis le geste à faire.
- **Administrateur :** « Comment va la plateforme ? », cinq relevés en texte, chacun menant à son écran.
- **Une phrase au plus sous un bloc :** « À retenir ». La description d'une carte passe dans une bulle (`CardHint`), sources et méthode dans un détail replié (`MoreDetails`).
- **Sans portefeuille :** une seule invitation, jamais une série de cartes vides.
- **Une couleur porte un sens :** vert et rouge sur le chiffre qui gagne ou perd, ambre sur une alerte, jamais sur la mise en page.

## 16. Références de design en principes (10/11/2026, lot C, EXT-68, ADR-056)

Les références données le 10/11/2026 servent de **principes**, jamais de modèles : aucun nom, slogan, image ni mise en page recopiés ; jamais de faux badge, réseau social, auteur ou chiffre ; l'identité Floorlight (couleurs, Bodoni Moda et Atkinson Hyperlegible, images d'archives en noir et blanc) reste dans les deux thèmes.

| Principe | Où il est appliqué |
|---|---|
| Barre du haut : recherche en pilule avec son raccourci, l'action principale en pilule | `TopBar` : « Rechercher » et « Ctrl K » ; « Passer un ordre » pour qui peut trader, en icône quand la barre manque de place (composition de l'image 5 d'EXT-236-R2 depuis le 23/11/2026, ADR-105 D2) |
| Rangée de cartes défilante : logo, nom, place, classe, dernier chiffre en gras, flèches | liste de suivi du tableau de bord (`CardRow`) ; les flèches s'effacent quand tout tient |
| Grille de quatre cartes : titre en gras et chevron, onglets en pilules, aperçu, une ligne, information discrète | « Ce que l'on fait dans la salle » (Découvrir) : image d'archive en aperçu, filtre par thème ; sur téléphone, l'image passe en vignette à gauche |
| Pied de page à colonnes : marque, langue, sources, titres en petites capitales grises, bannière finale | `SiteFooter` : « Français · formats fr-FR », sources officielles lues dans l'API, bannière « En pleine lumière » sur une ligne |
| Tableau de suivi : logo, mini-courbe verte ou rouge, prix, investi, valeur actuelle, rendement fléché, « Acheter » en pilule | positions ouvertes : courbe de 7 jours, prix moyen sous la quantité, investi sous la valeur actuelle (le tableau tient dans 1 084 px) |
| Tableau de bord d'investissement : valeur avec variation de la semaine et mini-courbe ; liste de suivi à mini-courbes | en-tête du tableau de bord (variation du jour, puis de la semaine près de la courbe) ; cartes de la liste de suivi |
| Version sombre : fond profond, bordures fines, densité, bandeau des cotations, « Dernière mise à jour il y a … », grands chiffres, tableau triable | thème sombre existant (§12, §15) ; logos dans le bandeau ; « Dernière mise à jour des cours différés il y a … » sur Marchés |

**Logos et pastilles :** trois tailles seulement, 20 px dans une ligne de texte (bandeau, ticket), 32 px dans une rangée ou une carte, 48 px en tête d'une fiche ; une seule pastille à initiales pour un instrument sans image, teintée d'après son symbole (jamais vert ni rouge), de la même taille que le logo qu'elle remplace (ADR-055).

**Exception à §11 (capitales espacées), limitée au pied de page :** la référence demande des titres de colonnes en petites capitales grises et une bannière finale en grandes capitales espacées. Ce sont des repères de navigation et une phrase signature, pas des étiquettes au-dessus d'un titre : ils restent, et nulle part ailleurs (ADR-056 D6).

**Chiffres et couleurs (critique du lot C) :** un flux de trésorerie (achat, frais, dépôt) s'écrit avec son signe, sans vert ni rouge ; une variation arrondie à 0,00 % n'a ni flèche ni couleur ; un gain ou une perte en tête de ligne a sa flèche, et le symbole qui le précède garde la couleur du texte.

## 17. Le cadre et le tableau de bord professionnel (12/11/2026, lot 2, EXT-89, ADR-065)

D'après les principes d'une capture de référence décrite dans la demande (non jointe ; rien de son nom, de ses textes, de ses données ni de son avatar n'est repris).

| Pièce | Règle |
|---|---|
| Surfaces | fond `--bg` presque noir, cartes `--surface-1` à peine plus claires, bordure d'un pixel, rayon de carte 18 px, de boîte de dialogue 20 px, aucune ombre lourde ; un seul accent or ; vert et rouge seulement pour un gain, une perte ou le sens d'un ordre |
| Barre latérale | logo et devise courte, recherche en pilule, groupes titrés, entrées en minuscules (14 px) avec une icône Lucide au trait (18 px, trait 1,75, une seule famille, EXT-133), entrée active en pilule claire (`--pill-active`), liste de suivi compacte aux vraies cotations, repliable |
| Barre du haut | refaite par EXT-236-R2 (image 5, ADR-105 D2) : trois zones sur 64 px — l'emplacement (rubrique / page) à gauche ; la recherche avec « ⌘K » ; puis la pastille de séance (places ouvertes et heure, détail au clic), le badge de provenance, la puce des alertes de prix, « Passer un ordre » (seul bouton plein, émeraude `--gain`), Dali (contour et étincelle violets, couleur de l'IA), la cloche (pastille rouge, « 9+ » au plus) et le profil (avatar, nom et rôle, chevron) ; cases de 40 px, coins de 8 px |
| Téléphone | dock flottant opaque : cinq entrées à images et la recherche |
| Grands chiffres | décimales atténuées (`MutedDecimals`) ; chiffres de tableau en police mono, alignés à droite |
| Tableau de bord | ligne de contexte (portefeuille, badges, onglets soulignés Vue d'ensemble · Positions · Marchés · Mes widgets) ; rangée principale « Gain / perte » (barres verticales or et gris, feu de risque en pilule, quatre valeurs clés) et valeur du portefeuille (très grande, courbe fine sur grille pointillée, réticule, périodes 1J à Tout) ; bande de sept indicateurs avec ⓘ et mini-barres ; derniers ordres avec recherche |
| Administrateur | même cadre ; « Pilotage de la plateforme » à la place de la vue du portefeuille |

## 18. L'accueil : résumé des marchés et économie (12/11/2026, lot 3, EXT-90, ADR-066)

- Deux bandes après « Quatre marchés », sur papier puis plâtre : « Résumé des marchés » (cartes d'indices à filet, sans arrondi ; quatre listes) et « Économie » (une carte par zone, quatre chiffres ; publications à venir ; sources datées).
- Chaque chiffre porte sa nature (badge) et sa date ; un cours réservé aux inscrits dit « visible après connexion », jamais un chiffre.
- **Un seul bord pour toute la partie publique** : `public-frame` (`--d-edge`, 1 500 px au plus) pour la barre, les pages et le pied de page.
- L'image de « Quatre marchés » est une photo d'archive en noir et blanc (parquet du NYSE, 1963), dite comme telle dans son étiquette.

## 19. Le stress testing compris en 5 secondes (12/11/2026, lot 4, EXT-91, ADR-067)

- En entrant : une phrase (« On simule une crise sur une banque pour voir si elle reste solide. »), le schéma en quatre étapes et « Démo guidée ».
- Le verdict d'abord : « Résiste » ou « Fragile » en grand, solvabilité et liquidité « au départ → au plus bas », le seuil écrit en clair ; un autre indicateur rouge est « À surveiller ».
- Un schéma en étapes (`StepChain`) donne la même largeur à chaque étape ; sur téléphone, il peut passer en deux colonnes sans flèches.


## 20. Accueil fiable, effets au défilement, connexion devant la vidéo (13/11/2026, EXT-92 à EXT-96, ADR-068 à ADR-070)

- **Un chiffre qui s'explique est lui-même le bouton** (`ExplainedFigure`) : soulignement pointillé discret, curseur main, soulignement plein au survol et quand sa fiche est ouverte ; Entrée, Espace, Échap, toucher ; nom accessible qui commence par le texte visible (« 956 Actions : d'où vient ce chiffre ? »). Plus aucun bouton « ? » sur le site. Les bulles ⓘ de l'application, qui expliquent un terme, restent.
- **Une bande de données n'est jamais vide** : squelette à la taille des cartes pendant la lecture, puis, sans réponse fraîche, les dernières valeurs connues avec « Dernières valeurs connues, reçues le … ».
- **Tout élément marqué pour apparaître apparaît**, même ajouté après l'installation de l'observateur (données, session tardive).
- **Effets au défilement** (accueil seulement, tous pilotés par le gestionnaire unique ou l'observateur unique) : filet tracé en tête de chaque bande, chiffres qui comptent (largeur finale réservée, jamais sous les yeux), ruban du résumé qui glisse avec la page (jamais tout seul), parallaxe légère des photos ; barre de lecture dorée. Rien de tout cela avec « réduire les animations ».
- **Pied de page** : « En pleine lumière » en ivoire devant la façade du NYSE la nuit, assombrie dans le fichier (gris 96 au plus, 5,9:1).
- **Connexion et écrans d'identité** : page fixe, jamais de défilement ; vidéo en plein écran sous un voile noir à 62 % ; formulaire sur un panneau de papier opaque, à droite dès 1 024 px ; logo en ivoire. Quatre boutons de fournisseurs toujours visibles (deux par ligne avec leur nom ; une ligne de marques sur un écran de 760 px de haut au plus) ; « Mot de passe oublié ? » sous le mot de passe. Captures : `docs/captures/design/lot-5/avant-apres/`.
- **Champ mot de passe** : le bouton « afficher » est posé dans le champ, centré sur lui, quel que soit le libellé au-dessus.

## 21. Le « Command Center » de l'application connectée (29/11/2026, EXT-243, ADR-110)

Il remplace, pour l'application connectée seulement, les couleurs du § 3 et celles du « Terminal institutionnel » (EXT-191, ADR-096). La partie publique ne change pas, au pixel près.

- **Jetons** (`styles/terminal.css`) : fond `#080D16` ; deux surfaces `#101927` et `#121C2B`, qui donnent la profondeur ; bordures `#263244` ; texte `#F5F7FA` et secondaire `#8493A7` ; émeraude `#00C98B` pour la hausse, l'action principale, l'élément actif et le focus ; négatif `#F04458` ; bleu `#4C8DFF` pour l'information et `#7FB0FF` pour un lien ; ambre `#F5B94C` pour un avertissement ou une démonstration. Toutes les paires sont AA (ADR-110 A1).
- **Typographie** : Inter pour l'interface, JetBrains Mono à chiffres tabulaires pour tout chiffre financier (`font-numeric`), libellés de section en capitales espacées de 12 px (`section-label`).
- **Forme** : rayon de 4 px (champ, bouton) ou 6 px (panneau, fenêtre) ; séparateurs de 1 px plutôt que des cartes empilées ; ni dégradé, ni verre dépoli, ni ombre lourde.
- **Signature** : un fin trait émeraude marque l'entrée active du menu ; l'Horloge des places et le Radar sont des composants communs.
- **Pas d'image décorative** sur une page de travail (ADR-110 A2.4) ; la partie publique garde les siennes.
- **Dates** : tout champ de date s'écrit « jj/mm/aaaa » (`DateField`), quelle que soit la langue du navigateur.

## Audit de direction artistique (EXT-244, ADR-111, 23/12/2026)

Cette partie prime sur les valeurs plus anciennes de ce document.

- **Couleurs** : menthe pour l'action, laiton pour la signature, bleu pour l'information. Valeurs dans `styles/tokens.css` et `styles/terminal.css`. Dégradés seulement sur les surfaces d'accueil.
- **Typographie** : Bodoni pour les grands titres publics ; Atkinson Hyperlegible pour les commandes, formulaires et textes de travail ; chiffres en Atkinson Hyperlegible Mono. Titre d'application 26 px, texte 14 à 15 px, métadonnées 12 px.
- **Rayons** : 6 px pour les commandes, 10 à 12 px pour les panneaux. Ombres prononcées réservées aux menus et dialogues.
- **Tableaux** : `TableToolbar`, recherche large, filtres, puis outils secondaires groupés. L'objet, son état et son action d'abord.
- **États vides** : petite icône, cause, action suivante. Aucune photographie dans les espaces de travail.
- **Mouvement** : 140, 180 et 220 ms. Révélations au défilement sur la partie publique seulement.
- **Accueil** : le risque avant l'achat ouvre la page, puis les 19 banques tunisiennes. Une section sans contenu à lire n'a pas sa place.
- **Graphique du Trader** : un clic donne un cours au ticket ; il n'envoie rien (ADR-113). Achat en tirets, vente en pointillés.

## Site clair et épuré (EXT-245, ADR-114, 24/12/2026)

Cette partie prime sur toutes les précédentes.

- **Couleurs** (les deux espaces) : `--bg` `#F3F7F5`, `--surface-1` `#FFFFFF`, `--surface-2` `#E9F1ED`, `--border` `#D3DFD9`, `--text` `#10221C` ; vert de l'action `#007A57`. Aucun thème sombre.
- **Carte vedette** (`hero-panel`) : dégradé vert, une par écran au plus, pour l'information qui décide.
- **Titres et texte** : Atkinson Hyperlegible, sauf les grands titres publics (h1, h2), en Bodoni Moda (ADR-116) ; **chiffres** : Hanken Grotesk, zéro non barré (ADR-115).
- **Tailles de l'application** : 13, 15 et 16 px (`text-xs`, `text-sm`, `text-base`).
- **Champs** : fond blanc, bordure `--field-border` (3:1 au moins), chevron sur une liste ; un choix sélectionné est vert.
- **Icônes** : lucide seulement ; `ChevronsUpDown` pour le tri, la fiole pour « Simulé », l'étincelle pour Dali.
- **Accueil** : du jour à la nuit, quatre étages épinglés (ADR-116). La promesse sur une vidéo, puis une capture de l'application, sans cours de fournisseur. Version finale validée le 24/12/2026.
- **Texte** : chaque information une seule fois ; le détail dans un volet fermé ; libellés de trois mots au plus, phrases de quinze mots au plus.
- **Proportions** : barre latérale 216 px ; pas de cadre vide, de carte étirée ni de défilement dans un panneau de saisie ; un montant ne se coupe jamais.

## Palette du flyer (EXT-254, 26/12/2026)

Le site, le flyer et la présentation partagent les mêmes couleurs ; elles remplacent le vert de l'ADR-114. Valeurs dans `tokens.css`, `terminal.css` et `didone.css`, contrastes vérifiés par les tests de tokens.

| Rôle | Couleur |
|---|---|
| Fond | crème `#F7F4EC` |
| Cartes | blanc `#FFFFFF` |
| Texte, titres, bouton principal | bleu marine `#0A1B33` |
| Accent (action, élément actif) | bleu `#1F3F73` |
| Petite touche | or `#D9B46A` sur fond marine ; `#76590F` quand il écrit sur fond clair |

Le vert et le rouge ne disent plus que le gain, la perte et le risque. Les logos ne changent pas.

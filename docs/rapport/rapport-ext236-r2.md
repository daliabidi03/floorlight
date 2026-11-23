# Rapport EXT-236-R2 — L'Intelligence Lab au plus près de cinq références, et un nouvel en-tête global

- **Demande :** [`docs/demandes/2026-11-23-ext236-r2.md`](../demandes/2026-11-23-ext236-r2.md) · **Décisions :** [ADR-105](../decisions/ADR-105-intelligence-lab-references-et-en-tete.md) · **Références :** `docs/design/references/ext236-r2/` (cinq maquettes).
- **Livraison :** cinq PR mergées une par une, chacune mise en ligne et vérifiée sur la plateforme réelle (ADR-032, sans CI) : `feat/ext236r2-entete`, `feat/ext236r2-strategies`, `feat/ext236r2-agent-ia`, `feat/ext236r2-mes-analyses`, `feat/ext236r2-structuration`.
- **Lecture :** « vérifié » = mesuré ou observé sur la plateforme réelle ou par un test qui passe ; « non vérifié » est dit chaque fois.

## 1. Les cinq références analysées

Les cinq images ont été lues avant toute modification et relues à chaque comparaison. Leur description écrite (zones, proportions, composants, ordre de lecture) est l'ADR-105 D1. Ce qui est repris : la composition, les zones, les proportions, la hiérarchie, la densité, le style des composants. Ce qui ne l'est pas (demande § 0.2) : les textes déformés, les chiffres, les cotes et annotations de maquette, la palette et la liste de polices dessinées, les photos de visages, le fond clair de l'image 3, les contrôles sans fonction réelle.

| Image | Page | Composition retenue |
|---|---|---|
| 1 | `/strategies` | configuration à gauche, résultats dominants au centre (courbe puis chiffres puis onglets), journal à droite |
| 2 | `/ai-agent` | bandeau d'avertissement ; configuration, performance comparée, analyse du modèle ; bande de provenance en pied |
| 3 | `/my-analyses` | historique filtrable à gauche, détail en sections à droite, en sombre |
| 4 | `/structuring` | onglets métier, paramètres 40 % et vue d'ensemble 60 % (anneau, barre empilée, tableau) |
| 5 | en-tête global | emplacement, recherche, état du marché et des données, agir, soi |

## 2. En-tête global (PR `feat/ext236r2-entete`)

### 2.1 Actuel → référence

| Élément | Actuel (`main` après la PR #89) | Référence (image 5) | Après |
|---|---|---|---|
| Composition | une rangée : recherche, pilule « heure │ places │ mode », bouton, icônes, nom et badge de rôle | trois zones : où l'on est, chercher, statut et actions | trois zones ; à droite, trois groupes (séance, agir, soi) |
| Où suis-je | rien dans la barre ; fil d'Ariane dans quelques pages | fil d'Ariane « … / page » | « rubrique / page » sur toutes les pages connectées, sur-titre au-dessus du titre des espaces de travail |
| État des marchés | texte collé « 20:49:16 UTC+1 │ 14/71 ouverts │ Réel différ… » (coupé) | pastille « 14/71 » sur « marchés ouverts » | pastille à deux lignes : places, filet, heure et fuseau |
| Provenance | dans la pilule, coupée sur le compte administrateur | badge distinct | badge distinct, sans cadre, statut renvoyé par le moteur (« Réel différé », jamais « temps réel ») |
| Action principale | bouton blanc « Passer un ordre » | bouton émeraude avec icône | bouton émeraude (icône seule quand la place manque) |
| Dali | icône de bulle grise | bouton distinct à étincelle | bouton à contour et étincelle violets (couleur de l'IA), « Demander à Dali » en toutes lettres quand la place le permet |
| Notifications | pastille bleue | pastille rouge | pastille rouge cerclée du fond |
| Profil | avatar et nom ; badge de rôle à part ; ampoule | avatar, nom, rôle, chevron | avatar, nom et rôle sur deux lignes, chevron (dès 1 296 px de barre) |
| Bandeau de cotations | 40 px, fond de surface, texte 14 px | 34 px, même fond que la barre | 36 px, même fond, texte 13 px, prix en gris, fondu aux bords |

### 2.2 Ce qui a été fait

Détail et seuils : ADR-105 D2. La barre du haut est la même sur toutes les pages connectées (elle n'existe que dans `AppShell`) ; l'accueil et les pages publiques ne la montent jamais (`public-pixels.spec.ts` vert).

- **Gauche, où l'on est** : `TopBarLocation` lit l'emplacement dans la carte des écrans (`screenLocation`, testé : rubrique puis page ; sur une fiche, la page parente en lien). Dans les espaces de travail, le fil d'Ariane de la page devient un sur-titre de rubrique, sauf quand il porte un lien vers une page parente.
- **Centre, chercher** : un champ de 40 px qui prend la place restante (11 à 26 rem), « Rechercher » jamais coupé, « ⌘K » dans sa case ; une loupe encadrée collée aux actions quand la fenêtre fait moins de 1 280 px ; dans le dock sur un téléphone.
- **Droite, trois groupes** : la séance (pastille « 14/71 » sur « marchés ouverts », filet, heure sur son fuseau ; compacte quand la barre est étroite) et la provenance (statut du moteur, toujours écrit) ; agir (« Passer un ordre » en émeraude, Dali à contour violet) ; soi (alertes de prix, cloche à pastille rouge, profil avec avatar, nom, rôle et chevron).
- **Bandeau de cotations** : même fond que la barre, 36 px, 13 px, prix en gris près de son symbole, logos assombris, fondu de 44 px aux bords. Aucune requête en plus : il lit ce qui était déjà lu.

### 2.3 Cinq différences visibles à l'œil nu

1. **Fil d'Ariane dans la barre** (à gauche, dès 1 440 px) : « Intelligence Lab / Stratégies », la page en blanc ; au-dessus du titre de la page, « Intelligence Lab » en sur-titre gris.
2. **Bouton émeraude « Passer un ordre »** (à droite) au lieu du bouton blanc ; Dali devient un carré à contour violet avec une étincelle (« Demander à Dali » écrit à 1 920 px).
3. **Pastille de séance à deux lignes** : « 13/71 » sur « marchés ouverts », un filet, l'heure sur « UTC+1 » ; plus de texte collé ni coupé.
4. **« Réel différé » à part**, sans cadre, icône grise, toujours écrit (« Différé » à 320 px).
5. **Bandeau de cotations fondu dans la barre** : même fond, texte plus petit, prix en gris, valeurs qui entrent et sortent en fondu ; la pastille de notifications passe du bleu au rouge.

### 2.4 Critique de design (sous-agent n° 1, image 5 et captures seulement, sans le code)

| Critère | Passage 1 | Passage 2 | Passage 3 |
|---|---|---|---|
| Hiérarchie | 7 | 8 | **8,5** |
| Séparation des zones | 6 | 8 | **8,5** |
| Lisibilité | 7 | 7,5 | **8** |
| Proportions | 7 | 7,5 | **8** |
| Ressemblance avec la référence | 7 | 7,5 | **8,5** |

Corrigé après le passage 1 : boîtes uniformes regroupées en trois groupes, provenance sans cadre et icône grise, recherche agrandie et jamais tronquée, barre et bandeau sur le même fond, bandeau en 13 px, marges de la barre égales à celles de la page (un seul bord à 32 px), chiffres moins gras, ampoule retirée du profil. Après le passage 2 : provenance toujours écrite (une icône seule se lisait comme une seconde horloge), pastille compacte sur barre étroite, page courante et loupe encadrée à 1 024 px, filets entre groupes à 1 920 px. Après le passage 3 (finitions conseillées, sans nouvelle note) : fondu du bandeau allongé à 44 px (une valeur à moitié sortie se lisait comme une autre), « Ordre » écrit avec son icône à 1 024 px, provenance détachée de Dali sur téléphone.

**Écarts volontaires, acceptés par la critique :** le sur-titre reste en casse de phrase (charte, docs/02 §11) ; l'avertissement réglementaire, partagé avec les pages publiques, n'est pas modifié ; à 320 px, le logo cède sa place à la provenance écrite.

### 2.5 Tests modifiés, et pourquoi

| Test | Raison |
|---|---|
| `SessionClock.test.tsx` (deux cas) | libellé changé : la pastille se nomme « 2/3 marchés ouverts, 20:49… » au lieu de « 20:49…, marchés : 2/3 ouverts, Simulé » ; le mode n'est plus dans la commande mais à côté, dans le même groupe (image 5) |
| `TopBar.test.tsx` « montre le rôle… » | contenu déplacé : le rôle entre dans le composant du profil, donc dans le nom de son bouton (« Mon compte : nom, rôle ») |
| `UserMenu.test.tsx` (cinq cas) | libellé changé : nom exact « Mon compte : Admin (démo) » → expression commençant par lui (le rôle suit) |
| `e2e/dashboard.spec.ts`, `e2e/markets.spec.ts`, `e2e/overlays.spec.ts` | libellé changé de la pastille (`/marchés : 14/71 ouverts/` → `/14/71 marchés ouverts/`) |
| `e2e/responsive.spec.ts` « la barre du haut tient sans chevauchement » | contenu déplacé : l'horloge est dans la zone de droite ; le test vérifie maintenant que chaque élément visible de la barre commence après la fin du précédent et reste dans l'écran (même intention, plus stricte) |

Ajoutés : `screen-location.test.ts` (4), `TopBar.test.tsx` « dit où l'on est » (1). Aucun test supprimé, affaibli ou sauté.

### 2.6 Défaut existant trouvé

`apps/web/src/shared/lib/page-purposes.ts` n'était pas au format Prettier depuis la PR #89 : `task lint:web` échouait sur `main`. Formaté (une ligne coupée en deux, texte identique ; corpus de Dali inchangé, vérifié par comparaison).

### 2.7 Captures avant / après

`docs/rapport/captures/ext236-r2/entete/` : `avant-apres-reference-1440.webp` (avant, après, après sur Stratégies, puis l'image 5), `avant-apres-390.webp`, et, pour les composants communs (`WorkspaceHeader`, barre, bandeau), le haut de chacune des pages qui les montrent, avant puis après : `pages-avant-apres-1440.webp` (marchés, trader, portefeuilles, historique, stress testing, stress tests publiés, agent IA, mes analyses, structuration, utilisateurs) et `pages-avant-apres-390.webp`. Les captures « après » viennent de la plateforme réelle (image `en-ligne-ext236r2e`).

### 2.8 Mesures et vérification (vérifié)

| Mesure | Résultat |
|---|---|
| Lint, formatage, types (`task lint:web`, `npm run typecheck`) | verts |
| Vitest | 1 856 réussis, 0 échec |
| Infrastructure (`task test:ci`) | 54 réussis |
| Dali (`DaliEvaluationIntegrationTest`, corpus régénéré avec l'ADR-105) | 97,0 / 80,0 / 80,0 %, identique à `main` |
| Suite d'interface (`task test:e2e`) | 464 réussis (dont `public-pixels.spec.ts` : pages publiques identiques au pixel près). Un premier passage a trouvé 10 échecs `label-content-name-mismatch` (axe) : le nom donné à la pastille de séance ne suivait pas son texte visible ; corrigé (nom tiré du contenu), suite rejouée entière |
| Série réelle (`task test:e2e:stack`, sans argument) | **309 réussis, 0 échec** (40,9 min), budget de requêtes compris |
| Images | web `04fc5d61bd5d`, core-api `c6c96f7dc9b5` (`en-ligne-ext236r2e`) ; retour `retour-ext236r2e` (web `f1c9a5f3d014`, core-api `bf7b0fae66b0`, les images d'avant) |
| Débordement horizontal | aucun à 1 920, 1 440, 1 280, 1 024, 768, 390 et 320 px sur l'en-tête ; Marchés à 390 px : 11 px **déjà présents avant** (section « Plus fortes hausses »), corrigés dans la PR suivante |
| Console | aucune erreur ni avertissement sur les pages capturées |

**Requêtes au premier affichage (plateforme réelle, `task requests:measure`), aucune 429 :**

| Page (compte) | Premier écran | Page entière |
|---|---|---|
| Tableau de bord (trader) | 14 | 17 |
| Marchés (trader) | 10 | 14 |
| Trader (trader) | 7 | 7 |
| Stratégies (trader) | 8 | 8 |
| Agent IA (trader) | 9 | 9 |
| Mes analyses (trader) | 7 | 7 |
| Structuration (trader) | 5 | 5 |
| Tableau de bord (administrateur) | 11 | 11 |
| Utilisateurs et rôles (administrateur) | 6 | 6 |

L'en-tête n'ajoute aucune lecture (emplacement calculé à partir de la carte des écrans, provenance et compte déjà lus). Le budget authentifié (≤ 15) est vérifié par `request-budget.spec.ts`, vert dans la série.

**Lighthouse téléphone (`task lighthouse:session`, médiane de trois passages, plateforme réelle) :**

| Page | Passages | Médiane | Accessibilité | CLS |
|---|---|---|---|---|
| Tableau de bord | 47, 95, 91 ; remesuré : 72, 95, 94 | 91 ; 94 | 100 | 0,002 |
| Marchés | 75, 94, 95 | 94 | 100 | 0 |
| Trader | 70, 98, 97 | 97 | 100 | 0,020 |
| Stratégies | 78, 98, 98 | 98 | 100 | 0 |
| Agent IA | 77, 96, 97 | 96 | 100 | 0 |
| Mes analyses | 79, 98, 98 | 98 | 100 | 0 |
| Structuration | 82, 99, 99 | 99 | 100 | 0 |
| Utilisateurs et rôles (admin) | 80, 98, 99 | 98 | 100 | 0 |

Le premier passage de chaque page est froid (cache vide, machine en swap) ; la médiane est au-dessus du seuil de 90 partout, sous l'objectif de 95 sur le tableau de bord (91, puis 94 remesuré machine moins chargée) et Marchés (94). Avant la PR, ces deux pages n'ont pas été remesurées dans les mêmes conditions (non vérifié) : les rapports précédents donnaient 96 (tableau de bord, EXT-110) et 94 à 98 (Marchés, EXT-226).

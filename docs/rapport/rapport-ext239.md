# Rapport EXT-239 — Refonte de la Formation (Académie, Salle des jeux, Arène, Suivi des apprenants)

- **Demande :** [`docs/demandes/2026-11-24-ext240-fin-et-ext239.md`](../demandes/2026-11-24-ext240-fin-et-ext239.md), partie B · **Décisions :** [ADR-106](../decisions/ADR-106-refonte-formation.md).
- **Livraison :** une PR par page, fusionnées une par une, chacune mise en ligne et vérifiée sur la plateforme réelle (ADR-032, sans CI) : `feat/ext239-academie`, `feat/ext239-salle-des-jeux`, `feat/ext239-arene`, `feat/ext239-suivi-apprenants`.
- **Lecture :** « vérifié » = mesuré ou observé sur la plateforme réelle, ou couvert par un test qui passe ; « non vérifié » est dit chaque fois. Les chiffres cités (« 2 leçons validées sur 22 ») sont ceux du compte trader de démonstration le 25/11/2026 ; l'écran les lit dans l'API.
- **Critique :** le relecteur UX n° 3 d'EXT-240, relancé par message (aucun nouveau sous-agent), ne voit que les captures. Seuil : 8/10 sur cinq critères, trois itérations au plus.

## 0. Anomalies d'audit sur les quatre pages

Aucune anomalie P0 ni P1 du registre EXT-238 ne touche l'Académie, la Salle des jeux, l'Arène ou le Suivi des apprenants. Deux P2 les concernent :

- **AUD-10** (données de démonstration, dont la Salle des jeux) : déjà corrigée par EXT-240 (lot 4). Le niveau 1 joué par le trader se voit sur la Salle des jeux.
- **AUD-08** (évaluation de Dali, question « comment est calculé le score de l'Arène ») : traitée avec la PR de l'Arène, où la formule est relue dans le code et `docs/formules.md`.

## 1. Académie (`/academy`, PR `feat/ext239-academie`)

### 1.1 Audit de la page avant refonte

Captures : [`avant/academie-1440.webp`](../captures/design/serie-106/avant/academie-1440.webp), [`avant/academie-390.webp`](../captures/design/serie-106/avant/academie-390.webp).

- **Hiérarchie :** la prochaine leçon est un bandeau mince au milieu de la page ; quatre boutons de même poids dans l'en-tête ; une grande image d'archive.
- **Densité :** les trois parcours sont déroulés en entier, l'un sous l'autre (22 leçons, 3 421 px de haut à 1 440 px, 7 674 px à 390 px).
- **Répartition :** les fiches des classes d'actifs sont en haut, presque vides (nom, ⓘ, durée).
- **États :** seuls « Validée », « Lue » et « À lire » s'affichent. Un quiz tenté sans réussite se lit « Lue ».
- **Composants partagés :** `PageHeader`, `Card`, `ButtonLink`, `FoldedPanel`, `StepChain`, `CourseProgressBar` (aussi utilisé par Ma progression), `EmptyState`, `ErrorState`, `Skeleton`.
- **États vide et erreur :** présents (« Aucun parcours pour l'instant », « Réessayer »), couverts par des tests.

### 1.2 Matrice de conservation

| Avant | Après | Vérifié par |
|---|---|---|
| Titre « Académie Floorlight » (h1) | Identique, rubrique « Formation » en sur-titre | e2e `academy.spec.ts`, test unitaire |
| Bouton « Salle des jeux » (si le rôle joue) | En-tête, petit bouton, même règle (EXT-123) | test « ne montre pas la Salle des jeux au formateur » |
| — | Bouton « Arène » dans l'en-tête, si le rôle peut l'ouvrir (§ 4.2) | test unitaire « ouvre Dali… » |
| Boutons « Scénarios de marché », « Stratégies avancées », « Ma progression » | Colonne d'aide « Pour aller plus loin », chacun avec une ligne d'explication, même nom de lien | e2e `scenarios.spec.ts`, `advanced-strategies.spec.ts`, `academy.spec.ts` |
| « Comment apprendre ici » (volet replié, 4 gestes) | Identique, sous la carte de reprise | test unitaire (4 étapes) |
| « Votre prochaine étape » / « Nouveau ici ? Commencez par le début » | Même région, même logique (`recommendedStep`), enrichie : marque-page, aperçu, ce qui reste | tests unitaires EXT-31 |
| Glossaire « Un mot à comprendre ? » (champ « Votre question », bouton « Demander ») | « Besoin d'une explication ? », même champ et même bouton, plus l'accès à Dali | e2e `guided-tour.spec.ts` (assistant) |
| 4 fiches des classes d'actifs (région et noms de liens) | Identiques, avec définition visible, durée et état | e2e et test unitaire (4 liens, ordre) |
| Par parcours : couverture 720 px, niveau, leçons, durée, barre « Progression du parcours X », exercices, meilleure évaluation, « Continuer : leçon » | Carte de niveau : vignette 192 px, mêmes chiffres, même barre (même nom, même `aria-valuetext`), leçons lues, prochaine leçon, « Continuer » ou « Découvrir le parcours » | e2e (barre « 1 leçon validée sur 8 »), tests unitaires |
| Par parcours : 7 ou 8 leçons, chacune un lien, résumé, « Fiche · classe », durée, état | Dans l'onglet du parcours : mêmes leçons, même ordre, mêmes résumés et durées, numéros 01…, catégorie, 4 états | e2e (7 leçons Avancé), tests unitaires |
| « Évaluation finale » par parcours (lien) | Bloc au bout des leçons : disponibilité, résultat, exercices, « Passer » ou « Repasser l'évaluation » (même adresse) | test unitaire (adresse de l'évaluation) |
| Squelettes, erreur avec « Réessayer », état vide | Identiques ; la carte de reprise attend la progression (aucun saut) | tests unitaires |

**Rien n'a disparu :** 22 leçons, 3 niveaux, 3 évaluations, les exercices, les 4 fiches et les 6 accès.

### 1.3 Architecture visuelle finale

Quatre zones (§ 4.1) :

1. **En-tête :** rubrique, titre, progression générale (somme, ADR-106 D2), Salle des jeux et Arène.
2. **Reprendre mon apprentissage :** carte à deux volets, le seul bouton plein de la page.
3. **Mes parcours :** trois cartes de niveau, puis les leçons du parcours choisi en onglets (`?parcours=`), l'évaluation finale au bout ; puis les fiches des classes d'actifs.
4. **Colonne d'aide :** glossaire, Dali, autres espaces. À droite à partir de 1 280 px, sous les parcours ailleurs.

États d'une leçon (ADR-106 D1) : « Validée », « Quiz à reprendre », « Lue, quiz à passer », « À lire ». Chacun a une icône et un mot.

### 1.4 Composants

- **Créés :**
  - `LessonRibbon` : le marque-page ;
  - `LessonStatusBadge` ;
  - `LevelOverview` : les cartes de niveau ;
  - `AcademyAside` ;
  - `utils/lesson-state.ts` : états, compte, progression générale, avec ses tests.
- **Modifiés :** `AcademyPage`, `NextStepCard`, `NextStepCardPlaceholder`, `CourseCard` (devient le contenu d'un onglet), `AssetClassSheets`, `AssistantCard` (titre, option « empilé »).
- **Réutilisés sans changement :** `WorkspaceHeader`, `Tabs` (ADR-049 D1), `ButtonLink`, `button-styles`, `CourseProgressBar`, `HowToLearn`, `Skeleton`, `EmptyState`, `ErrorState`, le panneau de Dali (`useDaliPanelStore`).
- Aucune dépendance ni aucun jeton de design ajouté.

### 1.5 Captures avant/après

| | Avant | Après |
|---|---|---|
| 1 440 px, page | [avant](../captures/design/serie-106/avant/academie-1440.webp) | [après](../captures/design/serie-106/apres/academie-1440.webp) |
| 1 440 px, premier écran | [avant](../captures/design/serie-106/avant/academie-1440-ecran.webp) | [après](../captures/design/serie-106/apres/academie-1440-ecran.webp) |
| 390 px, page | [avant](../captures/design/serie-106/avant/academie-390.webp) | [après](../captures/design/serie-106/apres/academie-390.webp) |
| 390 px, premier écran | [avant](../captures/design/serie-106/avant/academie-390-ecran.webp) | [après](../captures/design/serie-106/apres/academie-390-ecran.webp) |
| 1 024 et 768 px | — | [1 024](../captures/design/serie-106/apres/academie-1024.webp), [768](../captures/design/serie-106/apres/academie-768.webp) |

Hauteur de la page : 3 421 → 2 900 px à 1 440 px ; 7 674 → 5 923 px à 390 px.

### 1.6 Cinq différences visibles (où les voir)

1. **La prochaine étape devient la pièce centrale** (premier écran, en haut à gauche). Avant, un bandeau mince avec « Reprendre ». Après, une carte : titre de la leçon en grand, marque-page de 8 encoches avec sa légende, aperçu de la leçon, un seul bouton plein « Reprendre mon apprentissage », et « Il vous reste 6 leçons à valider (42 min de lecture) : une leçon se valide en réussissant son quiz ».
2. **Les parcours se résument au lieu de tout dérouler** (« Mes parcours »). Avant, 22 leçons empilées. Après, trois cartes alignées (progression, leçons lues, prochaine leçon, « Continuer »), puis des onglets qui n'affichent qu'un parcours à la fois.
3. **L'état de chaque leçon dit quoi faire** (liste du parcours ouvert). « Lue » devient « Lue, quiz à passer » ; « Quiz à reprendre » apparaît. Numéros 01 à 08, catégorie en pastille neutre. L'évaluation finale dit sa disponibilité, son résultat et les exercices du parcours.
4. **L'en-tête et les accès sont rangés** (haut de page). La progression générale est à côté du titre ; Salle des jeux et Arène sont deux petits boutons. Les autres destinations sont dans « Pour aller plus loin », chacune avec une ligne d'explication. L'aide est regroupée dans la colonne de droite.
5. **Les fiches des classes d'actifs sont remplies** (bas de page). Avant, en haut et presque vides. Après, icône, définition, durée et état, sur un fond distinct des parcours.

### 1.7 Critique (relecteur n° 3, captures seules)

| Critère | Itération 1 | Itération 2 | Itération 3 |
|---|---|---|---|
| Hiérarchie | 7 | 8 | **8** |
| Séparation des sections | 7 | 7,5 | **8** |
| Lisibilité | 7,5 | 7,5 | **8** |
| Clarté de l'action principale | 7 | 8,5 | **8,5** |
| Compréhension par un débutant | 6 | 8 | **8** |

Ce qui a changé d'une itération à l'autre :

- **Itération 1 → 2 :**
  - phrase « à valider » ;
  - « Lue, quiz à passer » ;
  - en-tête allégé ;
  - cartes alignées ;
  - glossaire empilé ;
  - évaluation « Passer l'évaluation ».
- **Itération 2 → 3 :**
  - cartes de niveau côte à côte seulement s'il y a la place (requête de conteneur) ;
  - bouton principal avant la phrase de ce qui reste, à 390 px ;
  - légende complète ;
  - catégorie neutre au lieu d'un faux lien.
- **Après l'itération 3 :** « vous êtes ici » au lieu de « à reprendre » dans la légende ; leçons lues sur chaque carte.

**Désaccord gardé (ADR-106 D0).** À l'itération 1, le relecteur demandait de retirer des éléments que la demande exige :

- la progression et les accès dans l'en-tête ;
- la définition des fiches ;
- « Continuer » par niveau.

Ils ont été remis sous une autre forme. La répétition qu'il signale entre le résumé d'une fiche-leçon et la définition de la fiche reste : la demande exige les deux (§ 4.4 et § 4.6, « conserver toutes les descriptions »).

### 1.8 Responsive, accessibilité, performance (plateforme réelle, `en-ligne-ext239a`)

| Contrôle | Résultat |
|---|---|
| Débordement horizontal à 390 et 320 px | 0 px (mesuré) |
| axe (WCAG) sur la page | 0 violation |
| Plus petit texte visible | 12 px (sur-titre « Formation ») |
| Clavier | flèches entre onglets, l'adresse suit (`?parcours=intermediaire`) ; « Voir les 7 leçons » ouvre l'onglet et y amène |
| Console | aucune erreur ni avertissement |
| Requêtes, trader, premier affichage | 8 (budget 15), 0 réponse 429 ; aucune requête de plus qu'avant |
| Lighthouse téléphone | 1ʳᵉ mesure : performance 81, **décalage 0,347** : la pastille de progression arrivait après coup, et la carte de reprise sautait de la leçon 1 à la bonne. Corrigé (place gardée, carte qui attend la progression). Deux mesures ensuite : **médiane 98** (passages 80/98/99 et 82/98/98 ; le premier passage, à froid, est toujours le plus lent), **accessibilité 100**, décalage **0,000** ([rapport](../captures/design/serie-106/lighthouse/lighthouse-academy-mobile.report.html)) |

### 1.9 Tests

- **Ajoutés :**
  - `lesson-state.test.ts` (2) ;
  - `AcademyPage.test.tsx` (3) : les quatre états tels que le serveur les donne et le marque-page ; l'onglet ouvert par l'adresse et l'évaluation au bout ; l'ouverture de Dali et les autres espaces ;
  - `e2e/academy.spec.ts` : après le quiz, la leçon est « Validée » dans la liste (parcours « lire une leçon → la valider »).
- **Modifiés** (libellé changé ou contenu déplacé, jamais affaiblis) :

| Test | Raison |
|---|---|
| `AcademyPage.test` « présente les trois parcours… » | contenu déplacé : les leçons Intermédiaire et Avancé sont dans leur onglet ; le test clique l'onglet |
| `AcademyPage.test` « un nouveau venu sait par où commencer… » | contenu déplacé : le titre de la leçon est sur sa propre ligne ; « Niveau Débutant » est un titre de carte |
| `AcademyPage.test` « montre ma progression… » | libellé changé : « Évaluation finale » → « Repasser l'évaluation du niveau Débutant » (une évaluation existe) |
| `AcademyPage.test` « conseille la prochaine leçon… » | libellés changés : « Reprendre » → « Reprendre mon apprentissage » ; « 7 leçons dans ce parcours » → « 7 leçons à valider dans ce parcours » |
| `e2e/academy.spec.ts` « un élève ouvre la fiche des obligations… » | contenu déplacé : clic sur l'onglet « Avancé » avant de compter ses 7 leçons |

- **Résultats :**
  - lint, typecheck ;
  - Vitest : 349 fichiers, 1 898 tests verts ;
  - série réelle complète : voir § 1.10.

### 1.10 Série réelle

Série `task test:e2e:stack` (sans argument) sur `en-ligne-ext239a`, le 25/11/2026 à partir de 03:48 UTC : **314 réussis, 0 échec** (635 au total, 321 sautés par conception : projets de l'interface seule), 40,9 min ; garde de provenance : 0. Avant la série : `requests:measure` (trader) : `/academy` 8 requêtes au premier affichage, 0 réponse 429.

### 1.11 Demandé mais sans donnée (Académie)

- **État « En cours » d'une leçon :** le serveur ne le donne pas (lue, score, validée seulement). Il n'est ni affiché ni déduit.
- **Catégorie d'une leçon qui n'est pas une fiche :** le serveur ne donne qu'une classe d'actifs, pour les fiches. Les autres leçons n'ont pas de pastille.
- **Suggestions contextuelles dans le champ de question :** le champ du glossaire n'en a pas. Le panneau de Dali, ouvert par « Ouvrir Dali », en propose trois pour la page.
- **Condition de disponibilité de l'évaluation :** il n'y en a pas côté serveur. L'écran dit « Disponible à tout moment ».

## 2. Salle des jeux (`/game-room`, PR `feat/ext239-salle-des-jeux`)

### 2.1 Audit de la page avant refonte

Captures : [`avant/salle-1440.webp`](../captures/design/serie-106/avant/salle-1440.webp), [`avant/salle-390.webp`](../captures/design/serie-106/avant/salle-390.webp).

- **Hiérarchie :**
  - le titre, une grande image d'archive et le bouton « Classement » ;
  - une carte de trois chiffres (score cumulé, niveaux réussis, règle de réussite en une phrase) ;
  - puis les cinq chapitres, chacun une carte avec ses niveaux en lignes de même poids.
- **Densité :** les 20 niveaux ont la même ligne, ouverts ou fermés (3 527 px à 1 440 px, 5 694 px à 390 px). Un nouveau joueur lit 19 fois « Fermé ».
- **Répartition :** rien n'explique Fictif, Simulé et Historique réel. La mention « Simulation éducative » est en bas de page. Le classement n'est qu'un bouton.
- **États :** Réussi, Fermé, Fermé par l'administration ; la raison de « Fermé » n'est lue qu'au lecteur d'écran.
- **États vide et erreur :** squelettes, erreur avec « Réessayer », mode test de l'administration ; tous couverts par des tests.
- **Composants partagés :**
  - `PageHeader`, `Card`, `DataBadge` (type de scénario), `ArchivePicture`, `Notice`, `ErrorState` ;
  - côté partie : `GameBriefingModal`, et les composants de scénario (`RunStatusCard`, graphiques, ordres, positions, `NewsFeed`, `DrawdownMeter`, `LevelReportCard`).

### 2.2 Matrice de conservation

| Avant | Après | Vérifié par |
|---|---|---|
| Titre « Salle des jeux » (h1), bouton « Classement » | Identiques ; rubrique « Formation », badge « Simulation éducative », bouton « Académie » (si le rôle peut l'ouvrir) | e2e `game-room.spec.ts` |
| Score cumulé, niveaux réussis | Bandeau : mêmes chiffres, barre, chapitres terminés, définition du score | tests unitaires, e2e (« 1 sur 20 ») |
| Règle « Finir en gain, sans perdre plus que la perte annoncée depuis le plus haut » | Panneau « Comment réussir un niveau ? » : objectif, perte autorisée (écart lu sur les niveaux), capital virtuel, trois types | test unitaire (écart 8 % à 20 %) |
| Mention « Simulation éducative — pas un conseil en investissement. » (bas de page) | Au pied du panneau des règles | test unitaire |
| Mode test de l'administration (avis) | Identique, plus « Ouvert pour le test » sur chaque niveau et « vos parties ne sont pas classées » | test unitaire, e2e `game-room-admin.spec.ts` |
| 5 chapitres (région « Chapitre N : titre »), leur description | Identiques, en grands groupes : numéro, progression, disponibilité | tests unitaires, e2e (région du chapitre 3) |
| 20 niveaux : rang, vignette, titre, type, description, perte maximale, places (liens), meilleur score, parties | Identiques ; cartes pour les niveaux ouverts, lignes compactes pour les verrouillés (description sur 2 lignes, 3 au téléphone) | tests unitaires, e2e (lien « Frankfurt » d'un niveau verrouillé) |
| « Jouer » / « Rejouer le niveau N : titre » | Mêmes noms ; boutons secondaires ; le bouton principal est dans le bandeau (« Commencer » ou « Continuer avec le niveau N ») | e2e, tests unitaires |
| « Fermé » (raison au lecteur d'écran) | « Verrouillé » et « S'ouvre après le niveau N » (à l'écran pour le prochain, au lecteur d'écran pour tous) ; « Fermé pour l'instant par l'administration » inchangé | tests unitaires, e2e admin |
| Briefing (`?niveau=`), partie, rapport de fin de niveau | Inchangés : le parcours de jeu n'est pas touché | e2e `game-room.spec.ts` (partie jouée jusqu'au rapport) |
| Lien vers le classement | Bouton de l'en-tête, plus « Mon classement » : rang, trois premiers, classement complet | test unitaire, e2e |

**Rien n'a disparu :**

- les 5 chapitres, les 20 niveaux et leurs descriptions ;
- les règles de perte et les places ;
- le briefing, la partie et le rapport ;
- le classement et le mode test.

### 2.3 Architecture visuelle finale

Les quatre zones de la demande (§ 5.1) :

1. **En-tête et bandeau de progression**, avec le seul bouton principal : le prochain niveau à jouer, premier ouvert et pas encore réussi, d'après l'API.
2. **Chapitres et niveaux** : la zone la plus large, à gauche.
3. **« Comment réussir un niveau ? »**.
4. **« Mon classement »**.

Les zones 3 et 4 sont à droite à partir de 1 280 px. Plus étroit, elles viennent après les chapitres : le bouton et les niveaux restent dans le premier écran, et les règles d'un niveau se relisent dans son briefing, avant chaque partie.

États d'un niveau (ADR-106 D8) : Réussi, Pas encore réussi, Disponible, Verrouillé, Fermé pour l'instant par l'administration, Ouvert pour le test. Chacun a une icône et un mot.

### 2.4 Composants

- **Créés :**
  - `GameRoomProgress` : le bandeau ;
  - `GameRoomRules` ;
  - `GameRoomStanding` ;
  - `ChapterSection` ;
  - `utils/level-state.ts` (états, raison du verrouillage, prochain niveau, chapitres terminés, écart des pertes), avec ses tests.
- **Modifiés :**
  - `GameRoomPage` ;
  - `LevelCard` (carte ou ligne compacte) ;
  - la fixture `fake-game-room.ts`, qui sert aussi le classement.
- **Réutilisés sans changement :**
  - `WorkspaceHeader`, `DataBadge`, `ArchivePicture`, `Button`, `ButtonLink`, `Notice`, `ErrorState`, `Skeleton` ;
  - `useGameRoomLeaderboard` (Arène) ;
  - `GameBriefingModal` et toute la page de partie.
- Aucune dépendance ni aucun jeton de design ajouté.

### 2.5 Captures avant/après

| | Avant | Après |
|---|---|---|
| 1 440 px, page | [avant](../captures/design/serie-106/avant/salle-1440.webp) | [après](../captures/design/serie-106/apres/salle-1440.webp) |
| 1 440 px, premier écran | [avant](../captures/design/serie-106/avant/salle-1440-ecran.webp) | [après](../captures/design/serie-106/apres/salle-1440-ecran.webp) |
| 390 px, page | [avant](../captures/design/serie-106/avant/salle-390.webp) | [après](../captures/design/serie-106/apres/salle-390.webp) |
| 390 px, premier écran | [avant](../captures/design/serie-106/avant/salle-390-ecran.webp) | [après](../captures/design/serie-106/apres/salle-390-ecran.webp) |
| 1 024 et 768 px | — | [1 024](../captures/design/serie-106/apres/salle-1024.webp), [768](../captures/design/serie-106/apres/salle-768.webp) |

Hauteur : 3 527 → 3 589 px à 1 440 px (avec les règles, la légende et le classement en plus) ; 5 694 → 6 461 px à 390 px (les règles et le classement s'ajoutent sous les chapitres).

### 2.6 Cinq différences visibles (où les voir)

1. **En-tête** (haut de page). Avant : titre, « Classement » et une photo. Après : « Formation », icône, badge « Simulation éducative », boutons « Classement » et « Académie ».
2. **Bandeau de progression avec une seule action principale** (sous l'en-tête) :
   - score cumulé avec sa définition ;
   - « Niveaux réussis 1 sur 20 » et sa barre ;
   - « Chapitres terminés 0 sur 5 » ;
   - « Prochain niveau : La rumeur » et le bouton « Continuer avec le niveau 2 », dans le premier écran aux quatre largeurs.
3. **Règles, types de scénario et classement** (colonne de droite à 1 440 px ; après les chapitres plus étroit) :
   - « Comment réussir un niveau ? » : objectif, perte autorisée de 8 % à 20 %, capital virtuel ;
   - légende des trois types ;
   - « Mon classement » : rang et lien vers le classement complet.
4. **Chapitres** (en-tête de chacun) : grand numéro, barre « 1 réussi sur 3 », disponibilité écrite (« 2 niveaux ouverts sur 3 », « Verrouillé : s'ouvre après le niveau 7 »).
5. **Niveaux selon leur état** (chapitre 1, puis 2 à 5) :
   - avant, 20 lignes identiques avec « Fermé » ;
   - après, des cartes complètes pour les niveaux ouverts (état, meilleur score, parties, bouton) ;
   - et des lignes compactes pour les verrouillés (résumé, perte, places, type, cadenas). « S'ouvre après le niveau 2 » est écrit sur le prochain à s'ouvrir.

### 2.7 Critique (relecteur n° 3, captures seules)

| Critère | Itération 1 | Itération 2 | Itération 3 |
|---|---|---|---|
| Hiérarchie | 6 | 7,5 | **8,5** |
| Séparation des sections | 7 | 8 | **8** |
| Lisibilité | 7 | 7 | **8** |
| Clarté de l'action principale | 6 | 7,5 | **8,5** |
| Compréhension par un débutant | 6,5 | 7,5 | **8** |

Ce qui a changé :

- **Itération 1 → 2 :**
  - bouton principal dans le bandeau ;
  - chapitres avant les règles sous 1 280 px ;
  - niveaux verrouillés en lignes compactes ;
  - légende des trois types ;
  - chapitres terminés ;
  - raison du verrouillage courte et réelle.
- **Itération 2 → 3 :**
  - bandeau en requête de conteneur (le bouton recouvrait les chiffres à 1 024 px) ;
  - bouton court sur une ligne, sous « Prochain niveau : … » ;
  - résumés sur deux lignes ;
  - raison à l'écran pour le seul prochain niveau.
- **Après :** résumés sur trois lignes au téléphone.

**Remarques non suivies, et pourquoi :**

- Les niveaux 12/18 et 17/19 portent le même titre et la même description. Ce sont des données du serveur que la demande impose de garder exactement (§ 5.5). La perte maximale (15 % puis 8 %) et la description du chapitre 5 disent la différence.
- La description du chapitre 3 est un texte du serveur.
- Le ⓘ de chaque type appartient à l'étiquette commune : il ouvre la définition du glossaire.

### 2.8 Responsive, accessibilité, performance (plateforme réelle, `en-ligne-ext239b`)

| Contrôle | Résultat |
|---|---|
| Débordement horizontal à 390 et 320 px | 0 px (trader et administrateur) |
| axe (WCAG) | 0 violation (une liste de définitions mal formée, trouvée en cours de route, corrigée) |
| Plus petit texte visible | 12 px |
| Console | aucune erreur ni avertissement |
| Requêtes, trader, premier affichage | 7 (une de plus qu'avant : le résumé du classement), 0 réponse 429 |
| Lighthouse téléphone | médiane **98** (passages 80/98/99), accessibilité **100**, décalage **0,000** ([rapport](../captures/design/serie-106/lighthouse/lighthouse-game-room-mobile.report.html)) |

### 2.9 Tests

- **Ajoutés :**
  - `level-state.test.ts` (3) ;
  - `GameRoomPage.test.tsx` : règles avec l'écart des pertes lu sur les niveaux, classement, mention ; prochain niveau dans le bandeau ; mode test (« Ouvert pour le test », « vos parties ne sont pas classées ») ;
  - `e2e/game-room.spec.ts` : bouton « Continuer avec le niveau 2 : La rumeur » après la réussite du niveau 1.
- **Modifiés :**

| Test | Raison |
|---|---|
| `GameRoomPage.test` « montre cinq chapitres… » | contenu ajouté : les règles et le classement ont un titre de niveau 2 ; le test garde les titres de chapitre |
| `GameRoomPage.test` « n'ouvre que le premier niveau… » | libellés changés : « Fermé » → « Verrouillé » ; « : s'ouvre quand le niveau précédent est réussi. » → « S'ouvre après le niveau N. » (toujours une par niveau fermé) |
| `e2e/game-room-admin.spec.ts` (2 lignes) | libellé changé : « Fermé » → « Verrouillé » |
| `e2e/game-room.spec.ts` | sélecteurs rendus exacts (`exact: true`) : « Rang 1 sur 205 » et « Voir le classement complet », nouveaux, contiennent « 1 sur 20 » et « Classement » ; plus strict, pas plus faible |
| `test/fake-game-room.ts` | la fixture sert aussi le classement, que la page lit désormais |

- **Résultats :**
  - lint, typecheck ;
  - Vitest : 350 fichiers, 1 902 tests verts, puis 1 903 avec le test du classement relu ;
  - série réelle : § 2.10.

### 2.10 Série réelle

Série `task test:e2e:stack` (sans argument) sur `en-ligne-ext239b`, le 25/11/2026 à partir de 04:59 UTC : **304 réussis, 2 échecs**, 8 non lancés (`request-budget` attend que tout passe) ; 38,6 min ; garde de provenance 0. Les deux échecs venaient de cette PR :

1. **`game-room-admin.spec.ts`.** La phrase du bandeau en mode test commençait par « Mode test de l'administration », le titre de l'avis que le parcours cherche par son texte : deux éléments au lieu d'un. Le bandeau dit maintenant « En test : … ».
2. **`game-room.spec.ts` : un vrai défaut, trouvé par la série.** Le résumé « Mon classement », lu sur la salle avant la partie, restait en cache. L'onglet du classement de l'Arène montrait donc l'ancien classement, sans le joueur qui venait de réussir. Une partie jugée relit maintenant la salle **et** son classement. Le test qui reproduit le défaut (`GameRunPage.test.tsx`) échoue sans la correction et passe avec.

Image reconstruite et remise en ligne (`en-ligne-ext239b`), puis :

- les deux fichiers rejoués : **3 réussis** ;
- `request-budget` seul : **8 réussis** ;
- garde 0.

Au total, les 314 tests du périmètre sont verts sur la même image.

### 2.11 Demandé mais sans donnée (Salle des jeux)

- **État « En cours » d'un niveau :** la réponse de la salle ne le donne pas. Une partie en cours se voit sur sa page ; le niveau compte ses parties.
- **« Échoué » :** le serveur ne dit pas si une partie terminée a échoué. Il donne le nombre de parties et « réussi ». L'écran dit « Pas encore réussi » pour un niveau joué sans réussite.
- **Raison d'une fermeture décidée par l'administration pour un joueur :** le serveur dit seulement « fermé ». L'écran dit la règle générale, « S'ouvre après le niveau N ».
- **Marchés d'un scénario fictif ou simulé :** seules les crises réelles ont des places de cotation ; les autres n'en affichent pas.

## 3. Arène (`/arena`, PR `feat/ext239-arene`)

### 3.1 Audit de la page avant refonte

Captures : [`avant/arene-1440.webp`](../captures/design/serie-106/avant/arene-1440.webp), [`avant/arene-390.webp`](../captures/design/serie-106/avant/arene-390.webp).

- **Hiérarchie :**
  - titre, badge « Simulé », grande photo ;
  - le volet « Comprendre l'Arène » ;
  - les onglets (Concours, Défis et badges, Salle des jeux) ;
  - puis, dans l'onglet Concours, cinq grandes cartes d'étapes **avant** la liste.
- **« Vous êtes ici » :** marqué sur « Choisir », même pour un joueur déjà inscrit à un concours en cours.
- **Cartes de concours :** période, capital, inscrits, date limite d'inscription, ma participation. Il manquait la durée, l'état des inscriptions dit en clair et le chemin pour trader dans son concours.
- **Score :** formule et départage dans un panneau à droite ; ni exemple ni « pourquoi ».
- **Inchangés :**
  - page d'un concours : présentation, dates, règles, garde-fous, ma participation, annonces, classement en direct ou final et sa date ;
  - onglets Défis et Salle des jeux ;
  - éditeur et publication du formateur ;
  - états vide et erreur.

### 3.2 Matrice de conservation

| Avant | Après | Vérifié par |
|---|---|---|
| Titre « Arène des traders », badge Simulé | Identiques ; rubrique « Formation », bouton « Salle des jeux » (si le rôle peut l'ouvrir) | tests unitaires |
| Volet « Comprendre l'Arène » (réponses et « Pourquoi chaque choix ») | Identique, sous le calcul du score (onglet Concours) ou sous les onglets (autres onglets) | test unitaire |
| Les 5 étapes d'un concours (texte de core-api) | Identiques, à côté de la liste : frise si la place le permet, une par ligne sinon ; aucune étape marquée sur la liste | test unitaire |
| Onglets Concours, Défis et badges, Salle des jeux (`?onglet=`), selon le rôle | Identiques | tests unitaires, e2e |
| Carte de concours (région nommée par son titre) : statut, période, description, capital, inscrits, date limite, ma participation, « Voir le classement » / « Voir les règles », « S'inscrire à … », « Publier », « Modifier » | Identique, plus : « Inscrit », état des inscriptions en clair, durée, « Trader dans ce concours » pendant le concours | e2e `arena.spec.ts`, `demo-story.spec.ts`, tests unitaires |
| Calendrier par mois, concours passés | Identiques | tests unitaires |
| Avis « Vous suivez les concours sans y concourir » (formateur) | Identique, plus la même phrase dans le statut | tests unitaires |
| « Comment se joue le classement » : formule, R, DDmax, départage | Identique, plus « Pourquoi le risque compte » et un exemple inventé, annoncé comme tel | test unitaire |
| Page d'un concours | Inchangée (son étape réelle reste marquée) | `CompetitionPage.test.tsx`, e2e |

**Rien n'a disparu :**

- les concours, leurs dates, règles et actions ;
- le classement et la formule ;
- les défis, les badges et le classement de la Salle des jeux ;
- la gestion du formateur.

### 3.3 Architecture visuelle finale

Les quatre zones de la demande (§ 6.1) :

1. **En-tête, puis statut de participation** en tête de l'onglet Concours, avec le seul bouton plein de la page : « Trader dans « … » », quand je suis inscrit à un concours en cours. Le statut lit la même liste que l'onglet et arrive avec elle, sans rien pousser (§ 3.8).
2. **La liste des concours** (prioritaire), juste sous les onglets.
3. **À droite à partir de 1 280 px**, après la liste plus étroit :
   - comment participer (les cinq étapes) ;
   - le calcul du score ;
   - le guide complet replié.
4. **Le classement de chaque concours**, sur sa page (« Voir le classement », « Mon classement »).

Le seul bouton plein (`primaryActionOf`, testé) :

- trader le premier concours en cours où je suis inscrit, depuis le bandeau ;
- sinon, s'inscrire au premier concours ouvert, sur sa carte.

### 3.4 Composants

- **Créés :**
  - `ParticipationStatus` ;
  - `utils/competition-text.ts` : `durationText`, `SIMULATION_NOTE`, `primaryActionOf`, avec leurs tests.
- **Modifiés :** `ArenaPage`, `CompetitionCard`, `CompetitionsSection`, `ArenaTabGuide` (frise compacte), `ScoreExplanation`, `utils/arena-steps.ts` (étape de la liste retirée).
- **Réutilisés sans changement :** `WorkspaceHeader`, `Tabs`, `DataBadge`, `Formula`, `TermLabel`, `ButtonLink`, `ArenaGuideCard`, `StatusPill`, `useCompetitions`, la page d'un concours.
- **Aucune requête de plus :** le statut lit la même liste que l'onglet.

### 3.5 Captures avant/après

| | Avant | Après |
|---|---|---|
| 1 440 px, page | [avant](../captures/design/serie-106/avant/arene-1440.webp) | [après](../captures/design/serie-106/apres/arene-1440.webp) |
| 1 440 px, premier écran | [avant](../captures/design/serie-106/avant/arene-1440-ecran.webp) | [après](../captures/design/serie-106/apres/arene-1440-ecran.webp) |
| 390 px, page | [avant](../captures/design/serie-106/avant/arene-390.webp) | [après](../captures/design/serie-106/apres/arene-390.webp) |
| 390 px, premier écran | [avant](../captures/design/serie-106/avant/arene-390-ecran.webp) | [après](../captures/design/serie-106/apres/arene-390-ecran.webp) |
| 1 024 et 768 px | — | [1 024](../captures/design/serie-106/apres/arene-1024.webp), [768](../captures/design/serie-106/apres/arene-768.webp) |

Hauteur : 1 397 → 1 825 px à 1 440 px ; 2 250 → 3 344 px à 390 px. Ce qui s'ajoute : le statut, les états des cartes, l'exemple, le « pourquoi » ; plus étroit, les étapes passent sous la liste.

### 3.6 Cinq différences visibles (où les voir)

1. **En-tête** (haut de page). Avant : titre et photo. Après : « Formation », icône trophée, titre et badge « Simulé », bouton « Salle des jeux ».
2. **Statut de participation, nouveau** (en tête de l'onglet Concours) :
   - « Inscrit à « Concours de la promotion » » et « Mon classement » ;
   - « 1 concours accepte encore votre inscription : s'inscrire à « Concours de démonstration » » ;
   - le seul bouton plein, « Trader dans « Concours de la promotion » ».
3. **Concours d'abord, avec leur état réel** (colonne de gauche, sous les onglets). Avant, les cinq étapes passaient avant la liste. Après, chaque carte montre :
   - l'état des inscriptions avec l'icône calendrier ;
   - la durée et l'étiquette « Inscrit » ;
   - « Trader dans ce concours ».

   La phrase de simulation est dite une fois, sous la liste.
4. **Étapes** (colonne de droite à 1 440 px). Avant : cinq cartes avec un « vous êtes ici » faux pour un joueur inscrit. Après : « 1. Choisir » … « 5. Finir », un verbe et une phrase par étape.
5. **Calcul du score** (colonne de droite) :
   - « Pourquoi le risque compte » ;
   - un exemple inventé et annoncé comme tel (Joueur A et Joueur B, même rendement de 10 %, scores de 8 et 0 points, calcul détaillé) ;
   - « En cas d'égalité ».

### 3.7 Critique (relecteur n° 3, captures seules)

| Critère | Itération 1 | Itération 2 | Itération 3 |
|---|---|---|---|
| Hiérarchie | 6,5 | 8 | **8** |
| Séparation des sections | 7,5 | 8 | **8,5** |
| Lisibilité | 7 | 8 | **8** |
| Clarté de l'action principale | 6 | 7,5 | **7,5** |
| Compréhension par un débutant | 7 | 8 | **8** |

Ce qui a changé :

- **Itération 1 → 2 :**
  - concours avant les étapes ;
  - « vous êtes ici » retiré de la liste ;
  - « Mon classement » dans le statut ;
  - « Trader dans ce concours » ;
  - frise sans écrasement ;
  - phrase de simulation dite une fois.
- **Itération 2 → 3 :**
  - un seul bouton plein ;
  - lien vers le concours ouvert dans le statut ;
  - « Comprendre l'Arène » sous le score.

**Écart noté (trois itérations au plus).** À l'itération 3, l'action principale était notée 7,5 : le seul bouton plein était sur la deuxième carte, sous le premier écran à 1 440 et 768 px. Corrigé après l'itération 3, sans nouvelle note :

- le bouton est passé dans le statut de participation (premier écran à toutes les largeurs, vérifié sur les captures) ;
- le lien dit son action (« s'inscrire à … ») ;
- les guillemets ne se séparent plus du titre.

**Remarques non suivies, et pourquoi :**

- le bouton « Salle des jeux » de l'en-tête mène à la salle elle-même ; l'onglet du même nom montre son classement ;
- la barre d'onglets défile déjà au téléphone (composant commun) ;
- le bas de la barre latérale est hors page.

### 3.8 Responsive, accessibilité, performance

| Contrôle | Résultat |
|---|---|
| Débordement horizontal à 390 et 320 px | 0 px (trader et formateur) |
| axe (WCAG) | 0 violation, trader et formateur. Un lien dans une phrase, distingué par la couleur seule, a été trouvé en cours de route et souligné. |
| Plus petit texte visible | 12 px. Le « 1 px » relevé est une espace sans largeur de la formule (KaTeX), pas un texte. |
| Console | aucune erreur ni avertissement |
| Requêtes, trader, premier affichage | 7, comme avant (le statut lit la liste de l'onglet), 0 réponse 429 |
| Lighthouse téléphone | 1ʳᵉ mesure : performance 86, **décalage 0,063**. L'onglet était poussé par le statut placé au-dessus, qui arrivait après le guide (la machine était aussi chargée par un autre projet). Le statut a été déplacé en tête de l'onglet Concours : il arrive avec la liste, à la place de son squelette. Ensuite : **médiane 96** (passages 74/96/97), accessibilité **100**, décalage **0,000** ([rapport](../captures/design/serie-106/lighthouse/lighthouse-arena-mobile.report.html)) |

### 3.9 Tests

- **Ajoutés :**
  - `competition-text.test.ts` (action principale, durée) ;
  - `ArenaPage.test.tsx` : statut de participation, bouton du bandeau, carte (inscriptions, durée, capital virtuel, « Inscrit », « Trader dans ce concours »), phrase de simulation unique, calcul du score avec l'exemple et les égalités.
- **Modifié :**

| Test | Raison |
|---|---|
| `ArenaPage.test` « dit ce qu'est l'Arène… » | contenu changé : la liste ne marque plus « Choisir » comme étape en cours (fausse pour un joueur inscrit) ; le test vérifie les cinq étapes et l'absence de marque. La page d'un concours marque toujours la vraie étape (`CompetitionPage.test.tsx`, inchangé). |

- **e2e :** aucun parcours n'a eu à changer. Les noms des cartes (régions), de « S'inscrire à … », « Voir le classement » et « En cours » sont gardés, et le premier lien de chaque carte mène toujours au concours.

### 3.10 Mise en ligne et série réelle

- **Mise en ligne :** `en-ligne-ext239c` (retour : `retour-ext239c`). Construite à 14,3 Go libres, puis reconstruite à 16,7 Go après la correction du décalage.
- **Requêtes au premier affichage :** `/arena` 7, 0 réponse 429.
- **Série `task test:e2e:stack` (sans argument), le 25/11/2026 à partir de 09:07 UTC :** **297 réussis, 9 échecs**, 8 non lancés, en 54,0 min ; garde 0.
  - Aucun échec dans l'Académie, la Salle des jeux ou l'Arène. Les neuf sont ailleurs : limites de risque, risque, agent de trading, récit de la salle, deux ordres, sentiment, audit du site administrateur, stress test.
  - Les symptômes sont ceux de la machine saturée par un autre projet : réponses 504, `net::ERR_NETWORK_CHANGED`, charge à 48, mémoire d'échange à 12,6 Go, une série de 54 min au lieu d'environ 40.
- **Après la baisse de la charge sous 10 :**
  - les huit fichiers rejoués : **30 réussis** (10,4 min), garde 0 ;
  - `request-budget` seul : **8 réussis**, garde 0.

Au total, tout le périmètre est vert sur la même image.

### 3.11 Demandé mais sans donnée (Arène)

- **Recherche et filtres dans le classement d'un concours :** le classement n'a ni recherche ni filtre côté serveur. Il rend tous les inscrits, avec leur rang et la ligne « (vous) ». Rien n'est ajouté.
- **« Statut » d'un participant dans le classement :** le serveur ne donne pas de statut par ligne, en dehors de « (vous) » et de la fin du concours.
- **Étape « vous êtes ici » sur la liste :** elle dépend de chaque concours. Elle n'est marquée que sur la page du concours, où elle est déduite de l'inscription et du statut.

## Parcours métier → test

| Parcours | Test e2e |
|---|---|
| Lire une leçon → la valider | `e2e/academy.spec.ts`, « un nouvel élève valide une leçon par son quiz, puis passe l'évaluation finale » : quiz réussi, barre « 1 leçon validée sur 8 », leçon « Validée » dans la liste |
| Lancer un niveau → bilan | `e2e/game-room.spec.ts`, « un élève réussit le premier niveau et entre au classement » : briefing, partie de 20 séances, rapport « Niveau réussi » et ses explications, retour à la salle (« Continuer avec le niveau 2 »), classement |
| S'inscrire à un concours → classement | `e2e/arena.spec.ts` : le formateur publie un concours, un apprenant s'y inscrit (« Inscrit le … » sur la carte), passe un ordre dans le portefeuille du concours, puis lit sa ligne « (vous) » au 1er rang du classement en direct ; `demo-story.spec.ts` (classement d'un concours de démonstration) |
| Ouvrir un apprenant → export | PR Suivi des apprenants |

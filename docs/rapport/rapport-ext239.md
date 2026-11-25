# Rapport EXT-239 — Refonte de la Formation (Académie, Salle des jeux, Arène, Suivi des apprenants)

- **Demande :** [`docs/demandes/2026-11-24-ext240-fin-et-ext239.md`](../demandes/2026-11-24-ext240-fin-et-ext239.md), partie B · **Décisions :** [ADR-106](../decisions/ADR-106-refonte-formation.md).
- **Livraison :** une PR par page, fusionnées une par une, chacune mise en ligne et vérifiée sur la plateforme réelle (ADR-032, sans CI) : `feat/ext239-academie`, `feat/ext239-salle-des-jeux`, `feat/ext239-arene`, `feat/ext239-suivi-apprenants`.
- **Lecture :** « vérifié » = mesuré ou observé sur la plateforme réelle, ou couvert par un test qui passe ; « non vérifié » est dit chaque fois. Les chiffres cités (« 2 leçons validées sur 22 ») sont ceux du compte trader de démonstration le 25/11/2026 ; l'écran les lit dans l'API.
- **Critique :** le relecteur UX n° 3 d'EXT-240, relancé par message (aucun nouveau sous-agent), ne voit que les captures. Seuil : 8/10 sur cinq critères, trois itérations au plus.

## Ce que je dois savoir

- **Quatre PR, une par page, fusionnées une par une :**
  - #101 Académie ;
  - #102 Salle des jeux ;
  - #103 Arène ;
  - Suivi des apprenants : § 4.
- **Chacune a eu :**
  - sa mise en ligne : `en-ligne-ext239a` à `d`, avec les retours `retour-ext239a` à `d` ;
  - sa série réelle complète ;
  - trois itérations de critique sur captures seules.
- **Aucun contrat d'API changé, aucune migration :** seul l'interface web a changé ; core-api et les services Python sont inchangés.
- **Tunnel des enseignants (`https://3c3cp945-5443.eun1.devtunnels.ms`) :**
  - il répondait 200 après les mises en ligne `ext239a`, `b` et `c` ;
  - le 25/11 vers 11:45 UTC, après la mise en ligne `ext239d`, il ne répond plus (délai dépassé ; le nom se résout) ;
  - c'est le transfert de port de VS Code : il ne se relance que depuis VS Code, avec vos identifiants (panneau « Ports », port 5443, visibilité publique) ;
  - je ne l'ai pas relancé et je n'ai pas rouvert les ports au réseau local ; le site répond normalement sur `https://localhost:5443`.
- **Règle de disque changée pendant la mission :** seuil de construction à 10 Go libres (votre demande du 25/11), noté au journal.
- **Mot de passe des comptes de démonstration :** inchangé depuis EXT-240, à lire dans `.env` (`DEMO_ACCOUNTS_PASSWORD`).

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

## 4. Suivi des apprenants (`/academy/learners`, PR `feat/ext239-suivi-apprenants`)

### 4.1 Audit de la page avant refonte

Captures : [`avant/apprenants-1440.webp`](../captures/design/serie-106/avant/apprenants-1440.webp), [`avant/apprenants-390.webp`](../captures/design/serie-106/avant/apprenants-390.webp).

- **Hiérarchie :** un titre et une grande photo, puis une carte « Apprenants » : recherche « Rechercher un élève », tableau de six colonnes, export CSV **sous** le tableau.
- **Indicateurs :** aucun.
- **Filtres :** la recherche seule ; pas de compte des résultats.
- **Défauts trouvés :**
  - 20 lignes par page dans une zone limitée à 28 rem : la moitié de chaque page était cachée dans un défilement interne ;
  - l'ordre dépendait de la réponse du serveur, sans être dit ;
  - au téléphone, un tableau coupé à deux colonnes.
- **Détail d'un apprenant :** sa page (`/academy/learners/:id`), la même vue que « Ma progression ». Inchangée.
- **Permissions :** `learner_progress:read` (formateur, administrateur). Inchangées.

### 4.2 Matrice de conservation

| Avant | Après | Vérifié par |
|---|---|---|
| Titre « Suivi des apprenants » (h1), pseudonyme seul | Identiques ; rubrique « Formation », nombre d'apprenants (core-api) | tests unitaires, e2e |
| Recherche « Rechercher un élève » | « Rechercher un apprenant » (libellé de la demande) | test unitaire, e2e `learning-content.spec.ts` |
| Colonnes : Élève, Leçons lues, Quiz réussis, Évaluations réussies, Exercices réussis, Dernière activité | Les six, dans l'ordre activité puis réussite ; « Élève » devient « Apprenant » ; « Démonstration » et « Rien encore » gardés | tests unitaires |
| Tri par colonne, pagination | Identiques ; 10 lignes par page, toutes visibles ; ordre par défaut dit (le plus récemment actif en tête) | tests unitaires |
| Lien vers la progression de l'apprenant | Identique | e2e (« ouvrir un apprenant ») |
| Export CSV (bas du tableau) | Action principale de l'en-tête ; exactement les lignes affichées (recherche et filtre compris), mêmes colonnes | e2e (fichier téléchargé et lu) |
| Erreur avec « Réessayer », squelette | Identiques ; les indicateurs ont leur propre erreur | tests unitaires |

**Rien n'a disparu :** les données des apprenants, la recherche, le tri, la pagination, l'export, le lien vers le détail, les permissions.

### 4.3 Architecture visuelle finale

Trois zones (§ 7.1) :

1. **En-tête :** nombre d'apprenants et « Exporter en CSV », seul bouton plein.
2. **Indicateurs de core-api** en une rangée compacte (§ 4.11).
3. **La carte « Apprenants » :**
   - recherche, filtre « Activité » (Tous, Actifs, Inactifs, En difficulté s'il y en a), nombre de résultats, « Réinitialiser » ;
   - le tableau, zone centrale ; une carte par apprenant au téléphone ; la colonne « Apprenant » figée au défilement horizontal.

Dans chaque ligne :

- « En difficulté » vient de la liste de core-api ;
- « Actif » suit la règle de core-api : dernière activité de moins de `activeWindowDays` jours, la même que l'indicateur (ADR-106 D16).

### 4.4 Composants

- **Créés :**
  - `utils/learner-activity.ts` : activité, filtre, ordre par défaut, avec leurs tests ;
  - `useClassroomOverview` (lit `/api/v1/learners/overview`, déjà utilisé par le tableau de bord du formateur) ;
  - `ClassroomFigure` (dans la page).
- **Modifié :** `LearnersPage`.
- **Réutilisés sans changement :**
  - `WorkspaceHeader`, `DataTable` (options existantes : cartes au téléphone, colonne figée), `SegmentedControl`, `TextField`, `Button`, `Skeleton`, `ErrorState`, `EmptyState` ;
  - `toCsv`, `downloadCsv`.
- **Essayé puis retiré :** une option « export au-dessus » du tableau commun. L'export est passé dans l'en-tête et l'option n'avait plus d'usage : `DataTable` est revenu à l'identique.

### 4.5 Captures avant/après

| | Avant | Après |
|---|---|---|
| 1 440 px, page | [avant](../captures/design/serie-106/avant/apprenants-1440.webp) | [après](../captures/design/serie-106/apres/apprenants-1440.webp) |
| 1 440 px, premier écran | [avant](../captures/design/serie-106/avant/apprenants-1440-ecran.webp) | [après](../captures/design/serie-106/apres/apprenants-1440-ecran.webp) |
| 390 px, page | [avant](../captures/design/serie-106/avant/apprenants-390.webp) | [après](../captures/design/serie-106/apres/apprenants-390.webp) |
| 390 px, premier écran | [avant](../captures/design/serie-106/avant/apprenants-390-ecran.webp) | [après](../captures/design/serie-106/apres/apprenants-390-ecran.webp) |
| 1 024 et 768 px | — | [1 024](../captures/design/serie-106/apres/apprenants-1024.webp), [768](../captures/design/serie-106/apres/apprenants-768.webp) |

### 4.6 Cinq différences visibles (où les voir)

1. **En-tête avec l'action principale** (haut de page). Avant : photo, et l'export en bas du tableau. Après : « Formation », icône, pastille « 205 apprenants », bouton plein « Exporter en CSV ».
2. **Indicateurs calculés par le serveur, nouveaux** (rangée sous l'en-tête) : « Actifs 0, lecture, quiz ou exercice ces 7 derniers jours » ; « En difficulté 0, au moins 2 quiz tentés sans réussite ».
3. **Recherche, filtre et compte** (carte « Apprenants ») : « Rechercher un apprenant », filtre « Tous / Actifs (7 j) / Inactifs », et « 205 apprenants affichés, le plus récemment actif en tête ; l'export reprend ces lignes. »
4. **Colonnes regroupées et ordre utile** (tableau) :
   - Apprenant, puis l'activité, puis la réussite ;
   - « Trader (démo) », actif le 08/11/2026, en tête ;
   - 10 lignes visibles par page, colonne « Apprenant » figée.
5. **Téléphone : une carte par apprenant** (390 px) : nom en lien, dernière activité et les quatre compteurs libellés, au lieu d'un tableau coupé.

### 4.7 Critique (relecteur n° 3, captures seules)

| Critère | Itération 1 | Itération 2 | Itération 3 |
|---|---|---|---|
| Hiérarchie | 6,5 | 8 | **8** |
| Séparation des sections | 7,5 | 8 | **8** |
| Lisibilité | 7 | 7,5 | **8** |
| Clarté de l'action principale | 6,5 | 8,5 | **8,5** |
| Compréhension par un débutant | 7 | 8 | **8** |

Ce qui a changé :

- **Itération 1 → 2 :**
  - 10 lignes par page au lieu de 20, la moitié cachée dans la zone limitée du tableau commun ;
  - ordre par défaut fixe et dit ;
  - export dans l'en-tête ;
  - indicateurs compacts, total une seule fois ;
  - colonnes activité puis réussite ;
  - cartes au téléphone ;
  - « Apprenant ».
- **Itération 2 → 3 :**
  - noms, dates et étiquettes sur une ligne (les 10 lignes tiennent à 768 px) ;
  - colonne figée ;
  - rangée d'indicateurs à la largeur de son contenu.

**Limites assumées** (mineures, notées par le relecteur) :

- pas de flèche de tri avant le premier clic : le tableau commun n'a pas de tri initial, et l'ordre par défaut est dit en une phrase ;
- en-tête « Dernière activité » sur deux lignes à 1 024 et 768 px (composant commun) ;
- deux formes de pseudonymes de démonstration : ce sont des données du serveur.

### 4.8 Responsive, accessibilité, performance (plateforme réelle, `en-ligne-ext239d`)

| Contrôle | Résultat |
|---|---|
| Débordement horizontal à 390 et 320 px | 0 px (formateur, administrateur) |
| axe (WCAG) | 0 violation |
| Plus petit texte visible | 12 px |
| Console | aucune erreur ni avertissement |
| Requêtes, formateur, premier affichage | 6 : une de plus qu'avant, les indicateurs de core-api. 0 réponse 429. |
| Lighthouse téléphone (formateur) | 1ʳᵉ mesure : médiane 98, **décalage 0,067** (la carte poussée par les indicateurs et la pastille du total). Corrigé en deux temps : rangée gardée pendant la lecture (0,011), puis squelette à la hauteur de sa phrase au téléphone. Ensuite : **médiane 95**, accessibilité **100**, décalage **0,004** ([rapport](../captures/design/serie-106/lighthouse/lighthouse-academy-learners-mobile.report.html)). |

### 4.9 Tests

- **Ajoutés :**
  - `learner-activity.test.ts` (3 : activité aux bornes, filtres, ordre) ;
  - `LearnersPage.test.tsx` : indicateurs de core-api, total dans l'en-tête, filtre « En difficulté », compte, réinitialisation, export actif ;
  - `e2e/learning-content.spec.ts` : export CSV téléchargé et lu (il contient l'apprenant cherché), pour le parcours « ouvrir un apprenant → export ».
- **Modifiés** (libellés changés) :

| Test | Raison |
|---|---|
| `LearnersPage.test` « montre chaque élève… » | « Rechercher un élève » → « Rechercher un apprenant » ; titre du tableau « Élèves et leur apprentissage » → « Apprenants et leur apprentissage » |
| `e2e/learning-content.spec.ts` | les deux mêmes libellés |

- **Résultats :**
  - lint, typecheck ;
  - Vitest : 351 fichiers, tous les tests de la page verts.
  - Pendant la suite complète, sous la charge d'un autre projet (charge 21), quatre tests sans lien avec la PR (recherche globale, connexion, bandeau des cotations, stress test) ont dépassé leur délai. Rejoués seuls, ils passent (8 sur 8 pour la recherche globale). Leur code n'a pas changé (`src/app` et `src/shared` identiques à `main`).

### 4.10 Série réelle

- **Mise en ligne :** `en-ligne-ext239d` (retour : `retour-ext239d`).
- **Requêtes au premier affichage :** `/academy/learners` 6 (formateur), 0 réponse 429.
- **Première série complète (sans argument) :**
  - elle s'est arrêtée au premier projet, celui du temps de réponse : 95ᵉ centile à 450 ms pour une limite de 300 ms ;
  - à ce moment, un autre projet portait la charge de la machine à 22 ;
  - les 634 autres tests n'ont pas été lancés.
- **Deuxième série complète, le 25/11/2026 à partir de 11:08 UTC :** **288 réussis, 13 échecs**, 13 non lancés (les suites des fichiers en échec), en 1,2 h ; garde 0.
  - Le temps de réponse passe, et tous les parcours de la Formation passent : Académie, Salle des jeux, Arène, contenus pédagogiques et Suivi des apprenants, dont l'export CSV.
  - Les treize échecs sont ailleurs : marchés, audit du site client et administrateur, connexion par fournisseur, structuration, ordres, identité, sentiment, paramètres de simulation, statistiques.
  - Les symptômes sont ceux de la machine saturée :
    - réponses 504 en rafales (12:40, puis 13:04) ;
    - « connection timeout expired » de PostgreSQL dans market-engine ;
    - charge de 34 à 43, mémoire d'échange à 16 Go sur 17 ;
    - un `vitest` d'un autre projet en cours.
- **Rejeux après la baisse de la charge sous 10 :**
  - les neuf fichiers en échec : 27 réussis, 5 échecs encore en 504, la charge étant remontée à 20 ;
  - les quatre fichiers restants : 19 réussis, 3 échecs en 504 ;
  - marchés et audit du site : **14 réussis** (5,5 min), garde 0 ;
  - `request-budget` seul : **8 réussis**, garde 0.
- Chaque test a réussi au moins une fois sur la même image. Aucun test n'a été modifié pour ces rejeux. Le dernier rejeu de chaque fichier est vert.

### 4.11 Demandé mais sans donnée (Suivi des apprenants)

- **Leçons lues, quiz, évaluations et exercices réussis, au total de la classe :** core-api ne les calcule pas. La demande n'admet que des indicateurs calculés par le serveur (§ 7.3), donc aucune somme n'est refaite à l'écran. Les valeurs restent par apprenant, dans le tableau.
- **Filtres « Progression » et « Niveau » :** aucune donnée par apprenant ne les définit (pas de niveau, pas de progression par parcours dans la liste).
- **Détail en panneau latéral :** le détail existe sur sa page dédiée, le lien du nom. La demande l'admet (« ou zone dédiée »).
- **Export détaillé par apprenant :** il n'existe pas ; l'export reste celui du tableau.
- **Moyennes par parcours** (`averagePassedShare`) : core-api les calcule et le tableau de bord du formateur les montre. La demande (§ 7.3) ne les cite pas et interdit d'ajouter des moyennes : elles ne sont pas reprises ici.

## Parcours métier → test

| Parcours | Test e2e |
|---|---|
| Lire une leçon → la valider | `e2e/academy.spec.ts`, « un nouvel élève valide une leçon par son quiz, puis passe l'évaluation finale » : quiz réussi, barre « 1 leçon validée sur 8 », leçon « Validée » dans la liste |
| Lancer un niveau → bilan | `e2e/game-room.spec.ts`, « un élève réussit le premier niveau et entre au classement » : briefing, partie de 20 séances, rapport « Niveau réussi » et ses explications, retour à la salle (« Continuer avec le niveau 2 »), classement |
| S'inscrire à un concours → classement | `e2e/arena.spec.ts` : le formateur publie un concours, un apprenant s'y inscrit (« Inscrit le … » sur la carte), passe un ordre dans le portefeuille du concours, puis lit sa ligne « (vous) » au 1er rang du classement en direct ; `demo-story.spec.ts` (classement d'un concours de démonstration) |
| Ouvrir un apprenant → export | `e2e/learning-content.spec.ts` : le formateur cherche l'apprenant du parcours (« Rechercher un apprenant »), exporte le CSV (fichier téléchargé, nom vérifié, il contient l'apprenant), puis ouvre sa progression |

## 5. Section 13 de la demande : où trouver chaque livrable

| Livrable demandé | Où |
|---|---|
| 1. Audit des quatre pages | § 1.1, 2.1, 3.1, 4.1 |
| 2. Inventaire des fonctionnalités conservées | matrices de conservation : § 1.2, 2.2, 3.2, 4.2 |
| 3. Architecture visuelle finale | § 1.3, 2.3, 3.3, 4.3 ; ADR-106 |
| 4. Composants créés, modifiés ou réutilisés | § 1.4, 2.4, 3.4, 4.4 |
| 5. Captures avant/après | § 1.5, 2.5, 3.5, 4.5 (`docs/captures/design/serie-106/`) |
| 6. Résultats responsive | § 1.8, 2.8, 3.8, 4.8 (1 440, 1 024, 768, 390 et 320 px) |
| 7. Résultats d'accessibilité | mêmes sections : axe, clavier, plus petit texte, couleur jamais seule |
| 8. Résultats Lighthouse | § 6 |
| 9. Résultats des tests | § 1.9 et 1.10, 2.9 et 2.10, 3.9 et 3.10, 4.9 et 4.10 |
| 10. Limitations restantes | § 7 |

## 6. Synthèse des mesures

| Page | Critique finale (hiérarchie, séparation, lisibilité, action, débutant) | Lighthouse téléphone (médiane, accessibilité, décalage) | Requêtes au 1er affichage | Débordement 390 / 320 px |
|---|---|---|---|---|
| Académie | 8 · 8 · 8 · 8,5 · 8 | 98 · 100 · 0,000 | 8 (inchangé) | 0 / 0 |
| Salle des jeux | 8,5 · 8 · 8 · 8,5 · 8 | 98 · 100 · 0,000 | 7 (+1 : classement) | 0 / 0 |
| Arène | 8 · 8,5 · 8 · 7,5 → corrigé · 8 | 96 · 100 · 0,000 | 7 (inchangé) | 0 / 0 |
| Suivi des apprenants | 8 · 8 · 8 · 8,5 · 8 | 95 · 100 · 0,004 | 6 (+1 : indicateurs) | 0 / 0 |

- Chaque page a eu un décalage de mise en page trouvé à la première mesure (0,347, aucun, 0,063, 0,067) et corrigé à sa cause : une place gardée pendant la lecture, ou un bloc déplacé là où il arrive avec ses données.
- Aucune réponse 429. Aucune erreur ni aucun avertissement de console.
- Objectif Lighthouse : 95, seuil 90. Les quatre pages sont au-dessus de l'objectif. Le premier passage, à froid, est toujours le plus lent (70 à 82) ; la médiane des trois fait foi, comme dans tout le projet.

## 7. Limitations restantes

- **Tunnel des enseignants coupé** (« Ce que je dois savoir ») : à relancer depuis VS Code.
- **Arène, action principale.** Notée 7,5 à la troisième itération. Corrigée ensuite (bouton dans le statut, premier écran à toutes les largeurs) sans nouvelle note : les trois itérations étaient faites.
- **Composants communs, non modifiés pour ne rien changer ailleurs :**
  - le ⓘ du titre est rejeté au bord à 390 px ;
  - l'en-tête « Dernière activité » passe sur deux lignes à 1 024 et 768 px ;
  - le tableau n'a pas de tri initial marqué.
- **Données du serveur gardées telles quelles :**
  - les niveaux 12/18 et 17/19 portent le même titre (seule la perte autorisée change) ;
  - certaines descriptions sont obscures (chapitre 3) ;
  - deux formes de pseudonymes de démonstration.
- **Tests Vitest sensibles à la charge de la machine :** recherche globale, connexion, bandeau des cotations, stress test. Ils dépassent leur délai quand un autre projet charge la machine, et passent seuls.
- **Séries réelles sous une machine partagée :**
  - pendant les séries des PR 3 et 4, un autre projet saturait la machine : charge jusqu'à 48, mémoire d'échange pleine ;
  - les échecs étaient des réponses 504 hors de la Formation ;
  - ils ont été rejoués après la baisse de la charge, sans toucher aux tests (§ 3.10, 4.10) ;
  - une série complète d'un seul tenant, sur une machine calme, reste à faire quand les minutes de CI reviendront (ADR-032).
- **Rien n'est fait sur la page de partie de la Salle des jeux ni sur la page d'un concours :** leur parcours est gardé tel quel, et la demande les cite comme « à préserver ».
- **« Demandé mais sans donnée »,** page par page : § 1.11, 2.11, 3.11, 4.11.

## 8. Questions probables du jury

1. **« Pourquoi ne pas afficher “en cours” pour une leçon, ou “échoué” pour un niveau ? »** Le serveur ne les donne pas. L'écran montre les états qu'il renvoie (lue, quiz tenté, validée ; joué, réussi, verrouillé), sans en déduire d'autres (ADR-106 D1, D8).
2. **« Comment est calculé le score de l'Arène ? »**
   - `score = R − ½ × DDmax` : le rendement, moins la moitié de la plus forte baisse depuis un plus haut ;
   - égalités : meilleur rendement, puis inscription la plus ancienne ;
   - c'est le code (`Standing`, `Leaderboard`) et `docs/formules.md` (F-ARN-01) ;
   - l'exemple de la page est inventé et le dit.
3. **« Le chiffre “Actifs” correspond-il au filtre ? »** Oui : la même règle que core-api, dernière activité de moins de 7 jours, avec la fenêtre lue dans sa réponse (D16).
4. **« Pourquoi pas de total des leçons lues de la classe ? »** La demande n'admet que des indicateurs calculés par le serveur. Core-api ne calcule pas ce total, donc l'écran ne le refait pas (D15).
5. **« Comment avez-vous mesuré la qualité de l'interface ? »**
   - trois itérations de critique par un relecteur qui ne voyait que les captures (seuil 8/10) ;
   - axe, Lighthouse, débordement à 390 et 320 px, nombre de requêtes ;
   - une série réelle complète de bout en bout par page.
6. **« Qu'avez-vous fait quand la critique contredisait la demande ? »** La demande prime : on change la forme, jamais la présence de ce qu'elle exige (ADR-106 D0). Exemple : la progression et les accès de l'en-tête de l'Académie, d'abord retirés puis remis.
7. **« Un bug trouvé en cours de route ? »** Oui, par la série réelle de la Salle des jeux. Le classement lu avant une partie restait en cache, et l'Arène montrait l'ancien classement. Corrigé avec un test qui le reproduit (§ 2.10).
8. **« Est-ce un jeu d'argent ? »** Non : capital virtuel, écrit partout ; ni mise, ni roue, ni gain réel ; la mention « Simulation éducative — pas un conseil en investissement » vient du serveur.
9. **« Qu'est-ce qui empêche de lancer un niveau ? »** La règle réelle de market-engine : un niveau s'ouvre quand le précédent est réussi, ou par choix de l'administration. Elle est écrite (« S'ouvre après le niveau N »).
10. **« Pourquoi 10 lignes par page dans le suivi ? »** La zone du tableau commun est limitée en hauteur. Avec 20 lignes, la moitié de chaque page était cachée dans un défilement interne, défaut trouvé par la critique (D17).

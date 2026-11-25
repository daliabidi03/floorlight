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

## Parcours métier → test

| Parcours | Test e2e |
|---|---|
| Lire une leçon → la valider | `e2e/academy.spec.ts`, « un nouvel élève valide une leçon par son quiz, puis passe l'évaluation finale » : quiz réussi, barre « 1 leçon validée sur 8 », leçon « Validée » dans la liste |
| Lancer un niveau → bilan | PR Salle des jeux |
| S'inscrire à un concours → classement | PR Arène |
| Ouvrir un apprenant → export | PR Suivi des apprenants |

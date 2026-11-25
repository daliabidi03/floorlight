# ADR-106 — Refonte de la Formation : Académie, Salle des jeux, Arène, Suivi des apprenants (EXT-239)

- **Statut :** accepté le 25/11/2026, décisions prises en autonomie (demande [`docs/demandes/2026-11-24-ext240-fin-et-ext239.md`](../demandes/2026-11-24-ext240-fin-et-ext239.md), partie B : « prends la décision la plus prudente, note-la dans l'ADR de la mission en cours et continue »).
- **Exigence :** EXT-239 (pages `/academy`, `/game-room`, `/arena`, `/academy/learners`).
- **Prolonge :** ADR-023 (Académie), ADR-049 D1 (un seul style d'onglets), ADR-096 (design system de l'application), ADR-101 (une page de données commence par ses chiffres), ADR-105 D2 (en-tête : rubrique en sur-titre), ADR-034 (valeurs de marché).
- **Livraison :** quatre PR, une par page, dans l'ordre de la demande ; chacune a sa mise en ligne (`retour-ext239x` / `en-ligne-ext239x`, une lettre par PR) et sa série réelle complète.

## Contexte

La demande veut quatre pages qui ressemblent à un environnement d'apprentissage, et non à des listes empilées, sans rien coder en dur : chaque valeur vient de l'API, un bloc demandé sans donnée n'apparaît pas, « lue », « validée » et « réussie » sont pris tels que le serveur les renvoie. Chaque page est critiquée sur captures seules par le relecteur UX n° 3 d'EXT-240, relancé par message (aucun nouveau sous-agent) : au moins 8/10 sur cinq critères, trois itérations au plus.

## D0 — La demande prime sur la critique

Le relecteur ne voit que les captures, pas la demande. À l'itération 1 de l'Académie, il a demandé de retirer des éléments que la demande exige (progression générale et accès à la Salle des jeux et à l'Arène dans l'en-tête, définition courte de chaque fiche, bouton « Continuer » de chaque niveau). Je les ai d'abord retirés, puis remis à l'itération 3 en relisant la section 4 de la demande. **Règle retenue :** une remarque du relecteur s'applique tant qu'elle ne retire rien de ce que la demande nomme ; sinon, c'est la forme qui change, pas la présence. Le rapport garde les deux avis.

## D1 — Les états d'une leçon : ceux du serveur, et rien d'autre

`GET /api/v1/me/learning-progress` donne, par leçon, `readAt`, `bestScore`, `questionCount` et `isPassed`. Ils donnent quatre états, dans cet ordre de priorité (`lessonStateOf`, testé) :

| Écran | Donnée du serveur | Demande (§ 4.6) |
|---|---|---|
| « Validée » | `isPassed` | Validée |
| « Quiz à reprendre » | `bestScore` présent, `isPassed` faux | À évaluer |
| « Lue, quiz à passer » | `readAt` présent, aucun score | Lue |
| « À lire » | rien | Non commencée |

« En cours » n'existe pas côté serveur : il n'est **ni affiché ni déduit** (rubrique « Demandé mais sans donnée » du rapport). « Lue » s'écrit « Lue, quiz à passer » : le relecteur a montré qu'un débutant lisait « 6 lues » comme « presque fini », alors qu'une leçon ne se valide qu'en réussissant son quiz (le même état, un libellé plus juste). Chaque état a une icône et un mot, jamais la couleur seule.

## D2 — Progression générale : une somme, pas une moyenne

L'en-tête dit « 2 leçons validées sur 22 » : la somme des `passedCount` et `lessonCount` des parcours (`overallProgressOf`). Aucun pourcentage ni moyenne de parcours n'est calculé. Les exercices restent par parcours (cartes de niveau, bloc d'évaluation), pour ne pas répéter la même information à deux endroits (§ 4.3).

## D3 — Académie : quatre zones, les leçons en onglets

- **Reprendre mon apprentissage** : niveau, « leçon n sur m », titre, marque-page (une encoche par leçon, état du serveur, légende en mots), le seul bouton principal de la page, puis ce qui reste « à valider » et son temps de lecture ; à droite, l'aperçu de la leçon (durée, définition). À 390 px, le bouton passe avant la phrase de ce qui reste, pour rester dans le premier écran.
- **Mes parcours** : une carte par niveau (vignette, leçons, durée, progression, exercices, évaluation, prochaine leçon). « Continuer » mène à la prochaine leçon d'un parcours commencé ; « Découvrir le parcours » ouvre l'onglet d'un parcours pas encore commencé. Côte à côte quand leur zone fait au moins 46 rem (requête de conteneur : c'est la place réelle qui compte, pas l'écran), empilées sinon ; côte à côte, leurs rangées s'alignent (grille partagée).
- **Les leçons de chaque parcours en onglets** (composant `Tabs` commun, ADR-049 D1), l'onglet ouvert dans l'adresse (`?parcours=debutant|intermediaire|avance`), par défaut le parcours conseillé. L'évaluation finale est au bout de la liste (§ 4.7) : disponibilité, résultat s'il existe, exercices du parcours, « Passer » ou « Repasser l'évaluation ».
- **Fiches des classes d'actifs** : nom, définition courte, durée, icône, état ; fond distinct des parcours.
- **Colonne d'aide** (à droite à partir de 1 280 px, sous les parcours ailleurs) : « Besoin d'une explication ? » (le glossaire, qui ne quitte pas la plateforme), « Une question plus large… Demandez à Dali » (ouvre le panneau de Dali, avec ses suggestions pour la page), puis Scénarios de marché, Stratégies avancées, Ma progression.

Les cartes de niveau ne deviennent pas des onglets, comme le proposait le relecteur : un seul style d'onglets dans toute l'application (ADR-049 D1).

## D4 — L'évaluation finale est disponible à tout moment

Le serveur ne la conditionne à rien (`EvaluationBriefing`, FOR-08). L'écran le dit (« Disponible à tout moment ») au lieu de laisser croire qu'il faut tout valider avant. « Réussie » n'est écrit que si `evaluation.isPassed` est vrai ; sans résultat, « Pas encore passée ».

## D5 — Images : vignettes d'archive déjà présentes

Chaque carte de niveau montre l'image d'archive déjà associée à son parcours (`COURSE_IMAGES`, licences et crédits dans `archive-images.ts`), dans son fichier de 192 px, affiché à 56 px, décorative (`alt=""`). L'image de couverture de 720 px de l'ancienne carte de parcours est retirée : jamais plus grande que l'information.

## D6 — Dali dans l'Académie : ouvrir le panneau existant

Le panneau de Dali n'accepte pas de question préremplie (son état ne porte que « ouvert » ou « fermé »). Plutôt que d'ajouter un contrat, la colonne d'aide ouvre ce panneau, qui propose déjà trois questions sur la page. Le bouton s'appelle « Ouvrir Dali », pour ne pas porter le même nom que « Demander à Dali » de la barre du haut (un nom unique par action).

## D7 — Aucun jeton de design ajouté

Les tailles et espacements viennent de l'échelle de l'ADR-096 ; aucun jeton n'a manqué. Plus petit texte de la page : 12 px (sur-titre « Formation »), mesuré.

## D8 — Salle des jeux : les états d'un niveau, ceux du serveur

`GET /api/v1/market/game-room` donne, par niveau, `isOpen`, `isEnabled`, `isPassed`, `attempts` et `bestScore`, et pour la salle `isTester`. Six états (`levelStateOf`, testé) :

| Écran | Donnée | Demande (§ 5.7) |
|---|---|---|
| « Réussi » | `isPassed` | Réussi |
| « Pas encore réussi » | ouvert, `attempts` > 0 | Échoué (le serveur ne dit pas « échoué ») |
| « Disponible » | ouvert, aucune partie | Disponible |
| « Verrouillé » + « S'ouvre après le niveau N » | fermé, activé | Verrouillé, avec sa condition |
| « Fermé pour l'instant par l'administration » | `isEnabled` faux | Verrouillé |
| « Ouvert pour le test » | `isTester` | En mode test |

**La condition de déblocage est celle du code.** `level_is_open` (market-engine, `domain/game_room.py`) ouvre un niveau quand le précédent, dans l'ordre 1 → 20, est réussi. L'administration peut aussi ouvrir ou fermer un niveau pour un joueur, et un scénario archivé ferme tout. Rien n'est inventé : pas de condition par chapitre, pas de score minimal. « En cours » n'est pas dans la réponse de la salle : il n'est pas affiché.

## D9 — Salle des jeux : le prochain niveau, seul bouton principal

Le bandeau propose le premier niveau ouvert et pas encore réussi (`nextLevelToPlay`), avec « Commencer » pour un premier jeu et « Continuer » ensuite. Il ouvre le même briefing que la carte. Les boutons des niveaux deviennent secondaires : un seul bouton plein par page (docs/02 §11). Le nom du bouton diffère de « Jouer le niveau N : … » : deux boutons ne portent jamais le même nom.

## D10 — Salle des jeux : niveaux verrouillés en lignes, chapitres d'abord sur écran étroit

Un niveau verrouillé tient en une ligne (description sur deux lignes, trois au téléphone) ; un niveau ouvert est une carte. La raison du verrouillage est à l'écran pour le prochain niveau à s'ouvrir, et au lecteur d'écran pour tous. Sa répétition sur 17 lignes masquait l'essentiel (relecture, itération 2). Sous 1 280 px, les chapitres viennent avant les règles et le classement : la demande veut que la zone des niveaux soit la plus importante, et les règles d'un niveau sont redites dans son briefing.

## D11 — Salle des jeux : un résumé du classement, une requête de plus

« Mon classement » lit `GET /api/v1/arena/game-room/leaderboard`, ouvert à tous ceux qui peuvent ouvrir la salle (`game_room:play`, et les rôles de suivi). La page passe de 6 à 7 requêtes au premier affichage, sous le budget de 15. Le rang affiché est celui que core-api calcule ; le mode test n'y figure jamais.

## D12 — Arène : la formule du score est celle du code

`Standing.of` et `Leaderboard.rank` (core-api) appliquent `score = R − ½ × DDmax` : rendement depuis le départ, moins la moitié de la plus forte baisse depuis un plus haut, relevée à l'inscription, chaque heure et à la fin. Le classement va par score décroissant, puis rendement décroissant, puis inscription la plus ancienne. C'est la formule F-ARN-01 de `docs/formules.md`, la même que celle de la demande. L'écran l'affiche telle quelle (KaTeX) avec ses deux termes reliés au glossaire. L'exemple du panneau est **inventé** et le dit (« Exemple inventé pour l'explication ») : Joueur A, +10 % et 4 % de baisse, 8 points ; Joueur B, +10 % et 20 %, 0 point.

## D13 — Arène : le statut de participation, sans requête de plus

Le statut lit la liste des concours déjà demandée par l'onglet (même requête, même cache) :

- les concours en cours ou à venir où je suis inscrit, et leur classement ;
- ceux qui acceptent encore mon inscription.

Inscrit à un concours en cours, le seul bouton plein de la page est là : « Trader dans « … » », vers le Trader ouvert sur le portefeuille du concours. C'est le même lien que « Passer un ordre » de la page du concours. Sinon, le bouton plein est « S'inscrire » sur la carte du premier concours ouvert (`primaryActionOf`).

## D14 — Arène : les étapes à côté de la liste, sans « vous êtes ici » sur la liste

La demande veut la liste des concours prioritaire et un parcours en cinq étapes. Les étapes vont dans la colonne de droite : une frise si leur zone fait au moins 56 rem, une étape par ligne sinon. Plus étroit, elles passent après la liste. « Choisir » n'est plus marqué « vous êtes ici » sur la liste : c'était faux pour un joueur déjà inscrit, et l'étape dépend de chaque concours. La page d'un concours garde la vraie étape (`competitionStep`).

## D15 — Suivi des apprenants : des indicateurs calculés par le serveur, et eux seuls

La demande n'admet que des indicateurs calculés par le serveur (§ 7.3). `GET /api/v1/learners/overview`, même permission que la liste, déjà lu par le tableau de bord du formateur, donne :

- le nombre d'apprenants ;
- les actifs sur `activeWindowDays` jours ;
- la liste des apprenants en difficulté (au moins `strugglingFailedQuizzes` quiz tentés sans réussite).

Les totaux de leçons lues, de quiz, d'évaluations et d'exercices réussis ne sont pas calculés par core-api : ils ne sont pas refaits à l'écran (« Demandé mais sans donnée »). Pendant la lecture, la rangée garde sa forme (squelettes), et aucune valeur du serveur n'est supposée.

## D16 — Suivi des apprenants : « Actif » et « En difficulté », les règles du serveur

`ClassroomOverview` (core-api) compte actif un apprenant dont la dernière activité date de moins de `ACTIVE_WINDOW_DAYS` jours (7). Le filtre et l'étiquette « Actif » appliquent la même règle (`isActive`, testé aux bornes) avec la fenêtre lue dans la réponse ; sans réponse, ni filtre ni étiquette d'activité. « En difficulté » est la liste du serveur, jamais recalculée. L'écran et l'indicateur comptent donc pareil.

## D17 — Suivi des apprenants : l'export en tête, exactement les lignes affichées

L'export CSV, action principale demandée dans l'en-tête (§ 7.2), écrit les colonnes du tableau (`csvValue`) pour les lignes affichées : recherche et filtre compris, toutes pages, dans l'ordre par défaut (le plus récemment actif en tête). C'est dit à l'écran. Un tri fait à la main dans les en-têtes ne change pas l'ordre du fichier. Le tableau passe à 10 lignes par page : sa zone commune est limitée à 28 rem, et 20 lignes y cachaient la moitié de la page.

## Conséquences

- Quatre PR fusionnées une à une : Académie (#101), Salle des jeux (#102), Arène (#103) et Suivi des apprenants (#104). Chacune a été mise en ligne avec son image de retour (`retour-ext239a` à `d`) et vérifiée par une série réelle complète, garde de provenance à 0.
- Le frontend seul change :
  - aucun contrat d'API, aucune migration, aucun service ;
  - aucun jeton de design ajouté (D7) ;
  - les composants communs (onglets, tableau, contrôle segmenté) sont repris tels quels.
- Les requêtes au premier affichage, mesurées sur la plateforme réelle :
  - Académie 8, Salle des jeux 7, Arène 7, Suivi des apprenants 6 ;
  - aucune réponse 429 ;
  - deux requêtes de plus en tout :
    - le résumé du classement de la Salle des jeux (D11) ;
    - les indicateurs du Suivi des apprenants (D15).
- Chaque bloc sans donnée du serveur est omis, et listé au rapport sous « Demandé mais sans donnée » : les totaux de la classe pour le formateur, par exemple.
- Les tests :
  - des tests ont été modifiés, pour des libellés changés ou du contenu déplacé (liste complète et raisons dans le rapport) ;
  - aucun test n'a été supprimé, affaibli ou sauté ;
  - des tests ont été ajoutés pour chaque règle d'état (leçon, niveau, concours, activité).
- Limite connue : à la troisième itération, l'action principale de l'Arène était notée 7,5/10. Elle a été corrigée ensuite, sans nouvelle note. L'écart est consigné au rapport (§ 3).

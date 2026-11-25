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

## Conséquences

- Tests modifiés (libellés changés ou contenu déplacé, liste complète dans le rapport) ; aucun test supprimé, affaibli ou sauté.
- Aucune requête de plus au premier affichage de l'Académie (même ensemble qu'avant, mesuré) ; aucun contrat d'API changé.

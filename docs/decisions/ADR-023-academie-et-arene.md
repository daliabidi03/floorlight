# ADR-023 — Académie et Arène (Phase 6)

- **Statut :** accepté le 02/11/2026 (tranches 6a à 6c ; complété à chaque tranche de la Phase 6).
- **Exigences concernées :**
  - OBJ-01, FOR-00 (outil pédagogique) ;
  - FOR-01 (parcours Débutant, Intermédiaire, Avancé ; leçons courtes, schémas interactifs, « Essayer dans le simulateur ») ;
  - FOR-02 (une fiche complète par classe d'actifs) ;
  - CTX-03 (chaque mécanisme du simulateur relié à une explication de l'Académie, et inversement) ;
  - EXT-08 (glossaire central réutilisé par l'Académie) ;
  - FOR-03 à FOR-08, ADM-03, ADM-10, ADM-11 dans les tranches suivantes.
- **Liens :**
  - [ADR-002](ADR-002-architecture.md) : modules du core-api, propriété des données ;
  - [ADR-005 §4](ADR-005-securite-identite-audit.md) : permissions `academy:learn`, `learning_content:manage` ;
  - formules F-EDU-01 et suivantes dans [formules.md](../formules.md).

## Contexte

Le module `learning` du core-api ne contenait que le glossaire central (EXT-08). La Phase 6 y ajoute l'Académie : des parcours de leçons rédigées pour de vrai, qu'un formateur modifiera ensuite depuis la console (ADM-03, tranche 6g).

## D1 — Contenus en base, chargés une fois depuis des fichiers JSON

- Options :
  - (a) des fichiers Markdown dans le paquet de l'interface ;
  - (b) des lignes SQL écrites à la main dans une migration ;
  - (c) des fichiers JSON relus dans git, chargés en base par une migration Java.
- **Choix : (c).** (a) mettrait du contenu en dur côté interface (règle d'or 15) et ne serait pas modifiable par un formateur (ADM-03). (b) rendrait des centaines de lignes de texte illisibles et impossibles à relire. Les fichiers `core-api/src/main/resources/academy/*.json` se lisent comme un document ; la migration `V40` les vérifie (D2) puis les écrit dans `core.courses` et `core.lessons`.
- Ensuite, la base fait foi : l'éditeur de la tranche 6g la modifie, sans retoucher les fichiers. Une correction officielle du contenu passe par une nouvelle migration.

## D2 — Une leçon est faite de blocs typés, jamais de HTML

- Une leçon : un titre, un résumé, une durée, des compétences, des sections ; chaque section a des blocs de quatre sortes : paragraphe, liste, exemple chiffré, « À retenir ».
- Plus un schéma interactif (D4), un lien « Essayer dans le simulateur » vers un écran de l'application, et des mots du glossaire.
- Pas de HTML ni de Markdown stocké : rien à assainir, aucune injection possible, et l'interface garde seule la mise en forme.
- **Vérifié au chargement** (migration et, en 6g, éditeur) : ordre des leçons, au moins 6 leçons par parcours, mots du glossaire existants, paramètres attendus par le schéma présents, lien vers un écran connu de l'application. Un contenu invalide fait échouer la migration : il n'arrive jamais à l'écran.

## D3 — Les fiches des classes d'actifs sont des leçons du parcours Débutant

- Options : (a) un écran « Fiches » à part ; (b) quatre leçons du parcours Débutant, repérées par leur classe d'actifs.
- **Choix : (b).** Une fiche se lit comme une leçon (schéma, quiz, progression) ; l'Académie les montre aussi en accès direct. Chaque fiche a les quatre parties exigées par FOR-02, vérifiées au chargement : définition, fonctionnement, risques, exemple chiffré.

## D4 — Schémas interactifs calculés dans l'interface

- Chaque leçon a un schéma de l'un de 21 types (carnet d'ordres, prix d'une obligation, fourchette, stop-loss, diversification…). Ses valeurs de départ viennent de la leçon (l'API) ; l'élève les fait varier avec des curseurs.
- Options : (a) chaque mouvement de curseur appelle l'API ; (b) le calcul se fait dans l'interface.
- **Choix : (b)**, comme l'aperçu de l'effet des paramètres de simulation (F-ADM-02 à 04) : des formules d'une ligne (rendement total, prix d'une obligation, VaR paramétrique…), recalculées à chaque mouvement sans attendre le réseau. Chacune a sa fiche F-EDU dans `formules.md` et son test avec un exemple calculé à la main.
- Les calculs de marché qui comptent (exécution, risque d'un portefeuille, prix Black-Scholes de la tranche 6d) restent dans les services : un schéma de leçon illustre, il ne remplace pas le moteur.
- Une série de cours d'illustration (moyennes mobiles) est synthétique et porte le badge « Synthétique » (règle d'or 6).

## D5 — Lien inverse : du glossaire vers la leçon

- `core.glossary_terms.lesson_slug` : la leçon qui explique le terme, la première du parcours qui le cite. La migration la remplit ; chaque bulle « C'est quoi ? » propose « Apprendre : <leçon> ».
- Avec « Essayer dans le simulateur » dans chaque leçon, le lien va dans les deux sens (CTX-03). Un test vérifie que les termes des mécanismes pratiqués (ordres, protections, portefeuille, risque, backtest) ont tous leur leçon.

## D6 — Un seul mode, guidé

`PROMPTS.md` demande un « Mode Découverte / Mode Pro » appliqué à toute l'interface. La décision du 28/10/2026, inscrite dans EXT-08 (`docs/01`, qui fait foi), l'a remplacé par une seule interface guidée, sans réglage de mode. Il n'est donc pas construit.

## D7 — Accès

L'Académie demande une session et la permission `academy:learn` (les quatre rôles l'ont). Le glossaire reste public ; son lien vers une leçon mène, sans session, à la connexion qui y ramène.

## D8 — Quiz et évaluation finale, corrigés par le serveur (tranche 6b)

- **Quiz d'une leçon** (FOR-08) : ses 5 questions au moins, écrites avec la leçon, chargées par la migration Java V42. Les bonnes réponses ne quittent jamais la base avant la réponse : `GET /lessons/{slug}/quiz` ne les donne pas ; `POST /lessons/{slug}/quiz/attempts` corrige et renvoie, pour chaque question, la réponse choisie, la bonne et son explication.
- **Seuils** : une leçon est validée à 80 % (4 sur 5) ; un parcours, à 70 % de son évaluation finale (7 sur 10). Arrondi au-dessus (`QuizRules`).
- **Évaluation finale** :
  - Options : (a) des questions fixes écrites à part ; (b) un tirage dans les quiz des leçons du parcours.
  - **Choix : (b).** Chaque tentative est un nouveau tirage, réparti sur toutes les leçons (une question par leçon dans un ordre tiré au sort, puis on recommence ; `EvaluationDraw`). Le tirage est enregistré (`quiz_attempts.questions`) puis corrigé **une seule fois** : une seconde copie de la même tentative est refusée (409).
- **Chaque élève ne voit que ses tentatives** : la tentative d'un autre répond 404, comme si elle n'existait pas.

## D9 — Progression (tranche 6b)

- **Leçon lue** : à son ouverture (`POST /lessons/{slug}/read`), la première date seulement. **Leçon validée** : son quiz réussi au moins une fois. **Compétences acquises** : celles de la leçon, à la première réussite de son quiz.
- **Historique** : les 30 dernières actions (lectures, quiz, évaluations), calculées à la demande depuis les tentatives et les lectures : pas de table d'activité en double.
- **Données personnelles** (SEC-05) : la section « académie » de l'export reprend les lectures et les tentatives. À la suppression du compte, elles restent rattachées au compte anonymisé, comme les portefeuilles.

## D10 — Bonnes réponses réparties entre les positions

En écrivant les quiz de 6a, la bonne réponse était le plus souvent en deuxième position (65 % des 110 questions, jamais en quatrième) : répondre toujours « B » aurait suffi à valider la plupart des leçons. Elles sont maintenant réparties (27 ou 28 par position), et un test le garde (`AcademyContentFilesTest`, au plus 30 % à une même position, jamais tout un quiz à la même). Les migrations V40 et V42 n'avaient tourné que sur la base de développement : leur somme de contrôle y a été mise à jour, sans rien supprimer.

## D11 — Exercices pratiques corrigés sur le compte réel (tranche 6c)

- **Un exercice** (FOR-03) : une consigne rattachée à une leçon (« Protégez une position avec un stop-loss entre 4 % et 6 % sous son prix moyen d'achat »), le lien vers l'écran où le faire, et une vérification parmi huit (`ExerciseCheck` : achat au marché exécuté, ordre limité qui attend au moins 1 % sous le cours, vente partielle, stop-loss dans une fourchette, objectif au moins deux fois plus loin que le stop, stop suiveur, trois classes d'actifs dans un portefeuille, détenir une classe d'actifs). Onze exercices, écrits dans `resources/academy/exercices.json`, chargés par V44.
- **Correction** :
  - Options : (a) un exercice « déclaré fait » par l'élève ; (b) une simulation à part, propre à l'Académie ; (c) l'état réel du compte au moment où l'élève demande la correction.
  - **Choix : (c).** L'élève pratique sur les vrais écrans (CTX-03), et le correcteur (`ExerciseGrader`, domaine pur) lit ses ordres, ses protections en place et ses positions ouvertes. L'explication dit ce qui a été trouvé (« le stop-loss de KO est à 2,5 % sous votre prix moyen d'achat ») et ce qu'il reste à faire ; un ordre qui attend l'ouverture de sa bourse est signalé comme tel.
- **Frontières des modules** : l'Académie ne lit jamais les tables des autres modules. Deux API en lecture seule s'ajoutent à la racine des modules, comme celles qui existent déjà : `portfolio.OwnerPositions` (portefeuilles d'un propriétaire, positions ouvertes avec classe d'actifs et prix moyen) et `trading.OwnerTrading` (ordres et protections en place de ces portefeuilles) ; le dernier cours vient de `market.LatestPrices`. Spring Modulith (`ModularityTests`) vérifie ces dépendances.
- **Chaque vérification est gardée** (`exercise_attempts`, V43) : un exercice reste réussi même si la position est vendue ensuite ; la progression compte les exercices réussis par parcours, et l'historique la première réussite de chacun. L'export des données personnelles les reprend.
- Les rôles qui ne passent pas d'ordres (analyste, formateur) voient les exercices avec un avertissement : la correction ne trouvera rien à vérifier.

## Conséquences

- Routes : `GET /api/v1/courses`, `GET /api/v1/lessons/{slug}` ; `GET /api/v1/glossary` renvoie aussi `lessonSlug`.
- Écrans : `/academy` (parcours, fiches des classes d'actifs), `/academy/lessons/:slug` (leçon).
- Les quiz des leçons sont écrits avec elles dans les mêmes fichiers (V42).
- Routes de la tranche 6b : `GET /api/v1/lessons/{slug}/quiz`, `POST /api/v1/lessons/{slug}/quiz/attempts`, `POST /api/v1/lessons/{slug}/read`, `POST /api/v1/courses/{level}/evaluations`, `POST /api/v1/evaluations/{attemptId}/answers`, `GET /api/v1/me/learning-progress`. Écrans : quiz en bas de chaque leçon, `/academy/evaluations/:niveau` (debutant, intermediaire, avance), `/academy/progress`.
- Routes de la tranche 6c : `GET /api/v1/lessons/{slug}/exercises`, `POST /api/v1/exercises/{code}/checks`.

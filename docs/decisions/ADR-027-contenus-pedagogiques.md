# ADR-027 — Contenus pédagogiques et suivi des apprenants (Phase 6, tranche 6g)

- **Statut :** accepté le 03/11/2026.
- **Exigences concernées :**
  - ADM-03 (gérer les modules de formation et les contenus pédagogiques ; acceptation commune ADM : un écran par élément avec liste, recherche, création, modification, archivage, chaque action auditée) ;
  - FOR-01, FOR-03, FOR-08 (leçons, exercices, quiz d'au moins 5 questions expliquées : ce que l'éditeur ne doit jamais casser) ;
  - PROMPTS.md, Phase 6 : « Le rôle INSTRUCTOR peut gérer les contenus » ;
  - ADR-005 §4 : permissions `learning_content:manage` et `learner_progress:read` (formateur, administrateur), prévues pour la Phase 6.
- **Liens :**
  - [ADR-023](ADR-023-academie-et-arene.md) D2 (blocs de texte sans HTML), D4 (schémas interactifs), D8-D11 (quiz, évaluation, progression, exercices) ;
  - [ADR-025](ADR-025-scenarios-de-marche.md) : même forme d'écran d'administration (scénarios de marché).

## Contexte

Le contenu de l'Académie (3 parcours, 22 leçons, 110 questions, 11 exercices) a été livré par des migrations qui lisent les fichiers `academy/*.json` ; il vit en base (`courses`, `lessons.content` en JSONB versionné, `quiz_questions`, `exercises`). Le domaine vérifie déjà chaque leçon (`Lesson`, `LessonBlock`, `LessonDiagram`, `SimulatorLink`), chaque question (`QuizQuestion`) et chaque exercice (`Exercise`, `ExerciseCheck`). Il manque l'écran qui permet au formateur de les faire vivre, et la vue qui lui montre où en sont ses élèves.

## D1 — Un éditeur structuré, contrôlé par le même domaine

- Options :
  - (a) un éditeur structuré : chaque champ de la leçon a son contrôle (sections et blocs, schéma choisi dans le catalogue avec ses valeurs de départ, lien vers un écran de l'application, mots du glossaire) ;
  - (b) un éditeur du JSON brut ;
  - (c) les textes seulement (titres, paragraphes), sans création.
- **Choix : (a).** (b) laisserait le formateur écrire un contenu que l'interface ne sait pas montrer ; (c) ne remplit pas « création, archivage ». Le serveur vérifie avec les records du domaine déjà testés : une leçon refusée l'est avec la même phrase qu'au chargement du contenu livré.
- Le catalogue de l'éditeur vient de l'API (`GET /api/v1/admin/learning-content/catalogue`) : schémas et leurs valeurs de départ, variantes, vérifications d'exercice et leurs seuils, écrans où mène « Essayer dans le simulateur ». Rien n'est recopié dans l'interface.

## D2 — Une leçon : brouillon, publiée, archivée

- Une leçon créée est un **brouillon**, invisible des élèves. Elle se **publie** quand elle a au moins 5 questions de quiz actives (FOR-08) ; le serveur refuse sinon, en le disant.
- **Archiver** retire la leçon des élèves : plan des parcours, évaluation finale, lien du glossaire. Lectures, tentatives et compétences acquises restent (historique). **Rétablir** la republie.
- L'identifiant (`slug`) est tiré du titre à la création et ne change plus : les adresses et l'historique y renvoient. Les quatre fiches de classe d'actifs (FOR-02) restent des fiches : leurs quatre parties sont exigées par le domaine.
- **Modifier** incrémente la version ; le formulaire envoie la version lue, et une modification faite entre-temps par un autre formateur est refusée (409) au lieu d'être écrasée.
- **Ordre** dans le parcours : « Monter », « Descendre » (au clavier, comme le tableau de bord).
- Les parcours (trois niveaux fixes) : titre et résumé modifiables.

## D3 — Une question modifiée est une nouvelle question

- Une tentative garde les questions posées par leur référence (leçon, rang). Modifier une question sur place changerait, après coup, ce qu'un élève a lu et le sens de sa réponse.
- **Choix :** modifier archive l'ancienne question et en ajoute une nouvelle, au rang suivant ; les tentatives passées montrent toujours la question posée. Archiver une question est refusé si la leçon publiée passerait sous 5 questions actives.
- Le quiz d'une leçon et le tirage de l'évaluation ne prennent que les questions actives des leçons publiées.

## D4 — Exercices : une vérification du catalogue, ses seuils bornés

- Un exercice se crée à partir d'une vérification existante (`ExerciseCheck`, corrigée par le code) avec ses seuils, sa classe d'actifs si elle en demande une, sa consigne et son lien vers le simulateur. Une vérification nouvelle demande du code : hors de l'éditeur.
- Modifier un exercice vaut pour les vérifications suivantes ; une vérification passée garde son résultat et son explication. Archiver le retire de la leçon.

## D5 — Suivi des apprenants (`learner_progress:read`)

- Options : (a) une liste des élèves et, pour chacun, sa progression (la même vue que « Ma progression », FOR-07) ; (b) des moyennes par parcours seulement ; (c) rien.
- **Choix : (a)**, la permission prévue par ADR-005 pour la Phase 6. Le formateur voit le **pseudonyme** de chaque client, jamais son adresse ; la page « À propos » le dit de nouveau une fois l'écran en service.
- Routes : `GET /api/v1/learners` (liste paginée, recherche par pseudonyme) et `GET /api/v1/learners/{userId}/learning-progress` (le contenu de `GET /api/v1/me/learning-progress`).

## D6 — Journal d'audit

- Chaque création, modification, publication, archivage et rétablissement (parcours, leçon, question, exercice) est inscrit au journal chaîné, avec la version ; l'usage des modules (ADM-11) le range dans « Académie ».

## Écartés

- **Éditeur WYSIWYG ou Markdown** : les blocs restent du texte simple affiché tel quel (ADR-023 D2), rien à assainir.
- **Suppression définitive** d'une leçon, d'une question ou d'un exercice : l'historique des élèves y renvoie ; on archive.
- **Schéma interactif nouveau depuis l'éditeur** : chaque schéma est un composant dessiné et testé ; l'éditeur choisit dans le catalogue.

## Conséquences

- Colonnes `lessons.status` (`DRAFT`, `PUBLISHED`, `ARCHIVED`), `quiz_questions.archived_at`, `exercises.archived_at` ; les lectures pour les élèves filtrent sur elles.
- Nouvelles actions d'audit et module « Académie » dans l'usage des modules.
- Écrans : Administration › Contenus pédagogiques (liste, leçon, questions, exercices) ; Apprendre › Suivi des apprenants.
- Un quiz peut avoir plus de 5 questions : la progression donne le nombre de questions de la meilleure tentative (`questionCount`), la leçon vue par l'élève son rang parmi les leçons publiées.
- Seuils des exercices bornés dans `Exercise` lui-même (pourcentage ≤ 90, rapport ≤ 10, 1 à 4 classes d'actifs, minimum sous le maximum) : contenu livré et éditeur passent par la même règle.
- `ArchitectureRulesTest` vérifie que deux contrats de l'API ne portent jamais le même nom : springdoc n'en ferait qu'un schéma.

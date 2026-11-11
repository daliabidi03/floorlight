# ADR-062 — Dali, l'assistant du site, à 0 €

- **Statut :** accepté le 11/11/2026, décisions prises en autonomie (programme de la semaine, lot I).
- **Exigences :** EXT-84 ; renforce EXT-09 (l'assistant de vocabulaire de l'Académie).
- **Liens :** [ADR-058](ADR-058-marches-expliques.md) (glossaire central), [ADR-005](ADR-005-securite-identite-audit.md) (permissions vérifiées côté serveur).

## Contexte

La demande : un assistant nommé Dali, son icône dans la barre du haut, à qui demander n'importe quoi sur le site (écrans, chiffres, méthodes, sources, comment faire) ; il s'appuie sur nos propres contenus, cite toujours la page ou le document, dit quand il ne sait pas, ne donne jamais de conseil en investissement et respecte les rôles ; un moteur à 0 €, justifié, avec un repli qui marche toujours ; reprendre l'assistant actuel s'il le remplace.

## D1 — Une recherche dans nos contenus, sans modèle de langue

| Option | Pour | Contre |
|---|---|---|
| **Recherche dans nos contenus, réponse par le passage cité, retenue** | 0 €, aucun service extérieur, rien d'inventé : chaque réponse est un passage écrit par nous, avec sa source ; instantané ; testable | ne reformule pas ; répond par extraits |
| Modèle de langue local (Ollama, quelques milliards de paramètres) | phrases fluides | plusieurs Go de mémoire sur une machine déjà chargée (le 11/11, la charge a fait tomber Docker) ; peut inventer ; difficile à tester ; un repli reste nécessaire |
| API d'un modèle hébergé | qualité | payant, données envoyées dehors : exclu (0 €) |

Le moteur (`DaliEngine`, domaine de core-api, sans Spring) normalise la question (accents, mots vides, racines de six lettres), pondère les mots rares (idf) et le titre plus que le texte, puis rend le passage le mieux placé et trois passages voisins. Il exige qu'une réponse contienne la moitié des mots de la question, les trois quarts si un mot n'existe dans aucun contenu (une question hors du site, « la capitale du Pérou »). Pour une question de définition (« c'est quoi »), le glossaire passe avant les fiches techniques. Ce moteur est aussi le repli : il n'a rien d'extérieur qui puisse tomber.

## D2 — Le corpus : le dépôt et la base

Les contenus des fichiers (les pages, leur objectif et la permission qui les ouvre ; les fiches de `docs/formules.md` ; les ADR ; les fiches des jeux de données) sont réunis par `infra/scripts/build_dali_corpus.py` dans `services/core-api/src/main/resources/dali/corpus.json`. Un test (`infra/ci/test_dali_corpus.py`) échoue si le corpus n'est plus à jour : un document modifié se reconstruit avec le script. Le glossaire et les leçons publiées sont lus en base à chaque question, toujours à jour.

## D3 — Citer, refuser, respecter les rôles

Chaque réponse porte sa source : la page (avec son lien), le glossaire, la leçon, ou le document du dépôt (« docs/formules.md, fiche F-SCN-05 »). Une demande de conseil (« dois-je acheter… ») reçoit un refus et une proposition d'explication. Chaque passage porte la permission qui l'ouvre (celle de la page dans la navigation, `academy:learn` pour une leçon) ; le serveur filtre selon les permissions du jeton : un client ne lit rien de l'administration.

## D4 — L'assistant de l'Académie reste, Dali le prolonge

L'assistant de vocabulaire de l'Académie (EXT-09) reste dans l'Académie : il répond aux mots du glossaire. Dali reprend le même glossaire et s'étend à tout le site, depuis la barre du haut. Rien n'est supprimé.

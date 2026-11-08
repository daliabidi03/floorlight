# ADR-047 — La Salle des jeux

- **Statut :** accepté le 08/11/2026 (lot 7), validé par l'utilisateur le 08/11/2026 (score, Q-learning en partie).
- **Exigences :** EXT-37 à EXT-41, et EXT-26 pour la Salle des jeux.
- **Documents liés :** [ADR-025](ADR-025-scenarios-de-marche.md) (scénarios de l'Académie), [ADR-040](ADR-040-fonctionnalites-originales.md) D7 (crises réelles), [ADR-046](ADR-046-strategies-et-agent.md) (stratégies, agent), `docs/formules.md` F-GAM-01 à F-GAM-07, `data/seeds/salle-des-jeux/README.md`.

## Contexte

La demande du 07/11/2026 (lot 7) : « Propose-moi les chapitres et les niveaux dans le plan, puis construis-les sans attendre ». Une Salle des jeux où l'élève rejoue des crises réelles et des mondes inventés, avec ses outils, un score, un classement relié à l'Arène et un rapport de fin de niveau.

## D1 — Vingt niveaux en cinq chapitres de difficulté croissante

| Chapitre | Niveaux | Perte autorisée |
|---|---|---|
| 1. Premiers réflexes | marché tranquille, rumeur, étude de marché (fictifs) | 15 %, 15 %, 12 % |
| 2. Les grands mécanismes | bulle, panique bancaire, contagion, choc de taux (fictifs) | 20 %, 20 %, 18 %, 15 % |
| 3. Les crises récentes | 2022, Covid 2020, dette 2011, 2008 (réels) ; krach éclair 2010 (simulé) | 15 %, 15 %, 12 %, 15 % ; 8 % |
| 4. La longue histoire | 2000, LTCM 1998, Asie 1997, 1987, 1929 (simulés) | 15 %, 12 %, 12 %, 10 %, 15 % |
| 5. Maîtrise | 2008 (réel), 1929 (simulé), tempête parfaite (fictive) | 8 %, 8 %, 10 % |

Un niveau est une partie de scénario ordinaire (mêmes ordres, même modèle d'exécution que le trading, ADR-025) et une perte maximale depuis le plus haut annoncée au départ. La difficulté monte par le mécanisme (réflexes, puis phénomènes, puis crises réelles), puis par la contrainte (Maîtrise : 8 %).

**Écarté :** des niveaux par classe d'actifs. La progression par mécanisme suit l'Académie (débutant, intermédiaire, avancé).

## D2 — Trois natures, toujours affichées, aucune donnée inventée en silence

- **Réel** (« Historique réel ») : les vrais cours de l'historique de Floorlight, lus au moment de jouer (2008, 2011, 2020, 2022). Une crise réelle refuse de se jouer sur un historique synthétique (ADR-040 D7).
- **Simulé** (« Simulé ») : les crises d'avant 2007, que l'historique de la plateforme n'a pas (ADR-016), et le krach éclair de 2010, dont les cours de la journée n'y sont pas. Chacune cite ses sources et dit que ses autres mouvements sont des ordres de grandeur arrondis.
- **Fictif** (« Fictif », étiquette nouvelle expliquée par le glossaire, V67) : marchés, entreprises et pays inventés (Valmont, Orientie, Brasserie Lumen, Nuvola), aucun nom réel. Les scénarios « bulle » et « hausse des taux » de l'Académie citaient le Nasdaq et 2022 : la Salle des jeux a ses propres versions inventées.

## D3 — Réussir, compter, classer

Réussi si la partie finit en gain sans dépasser la perte annoncée (F-GAM-01) ; il ouvre le suivant. Score : rendement, rendement par unité de perte, perte maximale (F-GAM-02) ; le score cumulé additionne le meilleur score de chaque niveau réussi. La partie est jugée une seule fois, à sa dernière séance, par le serveur. Les pondérations (1 000, 100, 500) sont un choix pédagogique, à valider par l'encadrant.

**Écarté :** le score de l'Arène (rendement − ½ drawdown, F-ARN-01), qui ne récompense pas assez la prudence pour un jeu dont la contrainte est la perte.

## D4 — Les outils du joueur ne lisent que les séances jouées

- **Ordres manuels :** ceux de la partie de scénario, au même modèle d'exécution que le trading (fourchette, frais, glissement).
- **Stratégies :** les quatre modèles du module Stratégies, réglés pour une partie de 20 à 60 séances (F-GAM-06), décidés par le code du backtest.
- **Modèles mathématiques :** GBM, Merton et Ornstein-Uhlenbeck calibrés, 500 chemins de 5 séances (F-GAM-05), étiquetés « Synthétique ».
- **Agent IA :** un agent Q-learning entraîné à l'instant sur 400 histoires synthétiques calibrées sur les séances jouées, comparé à « rester investi » sur 200 autres (F-GAM-07). Ce n'est pas l'agent PPO ou DQN du module Agent IA : celui-ci demande 554 séances réelles (ADR-046 D2), une partie en compte 20 à 60.

Les outils conseillent, le joueur décide. Le tirage dépend de la graine de la partie et de la séance : relu, l'avis ne change pas. Rien après la séance jouée n'est lu (test : `test_only_the_sessions_already_played_are_read`, et `lastClose` égal à la dernière clôture jouée dans le test d'intégration).

## D5 — Le classement vit dans l'Arène, sans doublon

market-engine tient les scores (`GET /internal/v1/game-room/leaderboard`) ; core-api les classe (F-GAM-04) et y met les noms d'affichage, jamais d'e-mail ni d'identifiant (`GET /api/v1/arena/game-room/leaderboard`). Une ligne par joueur, ma ligne même loin des premiers. Une panne de market-engine répond 503 `GAME_ROOM_UNAVAILABLE`.

## D6 — Les scénarios de la Salle des jeux rejoignent ceux de l'Académie

Les quinze scénarios nouveaux s'ajoutent après ceux de l'Académie : un élève peut s'y entraîner librement, sans score, avant de jouer le niveau. Un scénario archivé par un administrateur ferme son niveau sans casser la salle.

## D7 — Les places dans la Salle des jeux (EXT-26)

Chaque niveau rejoué aux vrais cours dit où se cotent ses instruments (New York, Francfort, Chicago), avec un lien vers la fiche de la place. Les niveaux fictifs et simulés n'ont pas de place : leurs actifs ne sont pas des instruments du catalogue.

## D8 — Le rapport de fin de niveau est calculé

« Ce qui s'est passé et pourquoi » et « Ce que vous auriez pu mieux faire » viennent de la partie (F-GAM-03), jamais d'un texte rédigé à l'avance ; ils finissent par l'avertissement « Simulation éducative — pas un conseil en investissement ».

## Conséquences

- Migrations : market-engine 0048 (chapitres, niveaux, parties, scénarios), core-api V67 (terme « Fictif »).
- Le nettoyage des données de test retire les parties de niveau avant les parties de scénario qu'elles désignent.
- À relire par l'utilisateur : les pondérations du score (D3), les pertes autorisées (D1), l'agent Q-learning à la place de l'agent PPO dans une partie courte (D4).

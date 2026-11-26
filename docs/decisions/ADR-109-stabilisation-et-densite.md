# ADR-109 — Finir la stabilisation et rendre l'application lisible d'un coup d'œil

- **Statut :** accepté (26/11/2026)
- **Exigence :** EXT-242 ([`docs/demandes/2026-11-26-ext242.md`](../demandes/2026-11-26-ext242.md)). Aucune fonctionnalité nouvelle.
- **Registre :** [`docs/audit/ext242/reste.md`](../audit/ext242/reste.md). Rapport : [`docs/rapport/rapport-ext242.md`](../rapport/rapport-ext242.md).

## D1 — L'historique réel est prolongé chaque jour (R-01)

**Contexte.** L'historique réel s'importe à la main (`task data:download`, puis `task data:import`). Rien ne le prolongeait : le backtest, les stratégies et les données des modèles d'IA s'arrêtaient au 03/11/2026, jour de l'import. Les graphiques continuaient grâce aux bougies du fil des prix, d'où l'impression qu'« un import ne tournait plus ».

**Choix.** Le service `official-data` ajoute chaque jour (UTC), dès son démarrage, les séances terminées depuis la dernière journée connue :
- actions, matières premières, devises : le graphique journalier de Yahoo Finance, lu avec les règles de l'import ;
- obligations : leur prix calculé sur les courbes officielles, déjà relevées chaque jour.

Une journée connue n'est jamais réécrite. Une source en échec garde son historique, et le passage suivant réessaie. Aucune donnée n'est inventée. L'import complet reste à la main : il remplace 4,7 millions de lignes et serait trop lourd chaque jour.

**Signalement.** Un historique est en retard quand sa dernière séance date de plus de 2 jours ouvrés avant la dernière journée de semaine terminée. Deux jours de marge, pour qu'un jour férié ne déclenche pas d'alerte. L'état est publié dans Redis : la supervision le lit sans lire le schéma de market-engine (chaque service garde son schéma). `task demo:check` le vérifie directement en base.

## D2 — Les sources sous le graphique d'une fiche (R-02, V-46)

Les bougies du fil portent la source du mode entier. Chaque source citée devient celle de l'instrument : Yahoo Finance, avec la page de son symbole ; la BCT pour une paire en dinar ; la courbe officielle pour une obligation. Elle est citée une seule fois, avec la date de sa dernière séance dans le graphique, à la place de la date du téléchargement.

## D3 — Un indice se compte en points (R-03, V-34)

Une seule règle à l'écran (`priceUnitOf`) : « pts » pour un indice, la devise de cotation sinon. Elle s'applique à chaque cours montré. L'API garde la devise de la place : c'est une donnée vraie, et seule l'unité du cours affiché change.

## D4 — Un client actif, une seule définition (R-04)

**Définition.** Un client actif est un client réel qui a fait lui-même, dans la fenêtre, une action gardée au journal (connexion comprise) ou une activité de formation (leçon lue, quiz rendu, exercice vérifié). Elle est écrite une seule fois (`core.client_last_activity`, V102) et lue par les statistiques et par le suivi des apprenants. La fenêtre est de 7 jours pour « actif ».

**Population.** Un client réel n'est ni un client synthétique de démonstration (`is_demo`), ni un compte d'essai (`is_test_account`). Deux décisions :
- Les comptes de l'histoire de démonstration (`task seed`, « Trader (démo) »…) sont des comptes d'essai. C'est la règle de l'inscription : une adresse `.test` fait un compte d'essai. Ils étaient créés par une autre voie, sans cette marque.
- Les comptes de parcours anonymisés depuis V100 sans marque la reçoivent aussi.

Partout, ces comptes sont exclus par défaut, et l'écran le dit :
- le tableau de bord écrit « clients réels seulement » ;
- les statistiques ont déjà leur filtre de population ;
- le suivi des apprenants a une pastille « Démos et essais » (les comptes de démonstration et d’essai), gardée dans l’adresse. Trois mots au plus : la règle de densité du texte (ADR-108 D15).

**Conséquence pour la démonstration.** Le suivi des apprenants s'ouvre sur les clients réels. Pour montrer la classe de démonstration, le formateur active la pastille (`?comptes=tous`). La liste de contrôle de la soutenance le dit.

## D5 — Ce que les parcours laissent dans la base de démonstration (R-05, R-08)

Le nettoyage existant (`infra/scripts/clean_test_data.sql`, lancé après chaque série) est étendu. Aucun autre outil n'est écrit.
- **Stress tests** : sur un compte de démonstration, seuls restent celui de l'histoire (le premier « Hausse des taux ») et les stress tests publiés. L'ancienne règle gardait tout « Hausse des taux », et la démo guidée des parcours en avait laissé 149 sur l'administrateur.
- **Sessions** : celles qu'une série ouvre sur ces comptes sont fermées comme une déconnexion, jamais supprimées.
- **Seuil de stress** : un réglage fait pendant une série est retiré. Sans ligne, le seuil est celui de la règle BCT (rouge 10 %, orange 12 %).

**Nettoyage ponctuel.** Il est lancé une fois, après un `pg_dump` complet hors du dépôt, et relu par le sous-agent n° 2. Il applique les mêmes règles à tout l'historique, mais seulement aux lignes prouvées créées par un parcours.

**Gardé.** Le journal d'audit est en ajout seul (SEC-07) : ses lignes de séries (connexions toutes les 2 minutes, scénarios « Partagé 1795… ») restent. On ne réécrit pas un journal chaîné.

## D6 — Le score des actifs ne se réentraîne plus à l'identique (R-06)

- Mêmes instruments, même période, même graine, mêmes mesures et mêmes explications : l'entraînement rend la version existante. Il ne crée ni nouvelle version, ni nouvel enregistrement dans le registre des modèles.
- L'active et les 3 versions les plus récentes restent listées ; les autres sont archivées (`archived_at`, migration 0013 d'ai-service), jamais supprimées.

## D7 — Les clients synthétiques « Actif » (R-07)

Le profil « Actif » des 200 clients synthétiques s'appelle « Dynamique » (« Démo Dynamique 003 »). La demande proposait « Démo Élève 003 » en exemple. « Dynamique » garde le sens du nom, qui est un profil de trading comme ses voisins Prudent, Débutant, Spéculatif et Diversifié, sans se lire comme le statut « Actif » d'un apprenant.

## D8 — Un concours le jour de la soutenance (R-09)

Aucune date de soutenance n'est écrite dans `docs/`. Il faut donc un concours qui court au moins 30 jours :
- `seed_story.py` en ouvre un, « Concours de la promotion — décembre 2026 », sur des heures rondes ;
- il y inscrit les concurrents, le débutant et le trader de démonstration ;
- `task demo:check` vérifie qu'un concours est en cours avec au moins 2 inscrits.

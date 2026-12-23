# Floorlight — Scénario de la démonstration (15 minutes)

> Pour l'étudiant, le jour de la soutenance. Avant : la [liste de contrôle](checklist-avant-soutenance.md) et `task demo:check` (« prêt »). Mot de passe des comptes : `DEMO_ACCOUNTS_PASSWORD` dans `.env`, jamais affiché ni dit.
>
> Fil conducteur : **chaque chiffre dit d'où il vient, le risque se voit avant l'ordre, l'IA dit ses limites.** Ce sont les trois moments forts (★).

## Les comptes et les données utilisées

| Compte | Rôle | Ce qu'on montre avec | Données nécessaires (vérifiées par `task demo:check`) |
|---|---|---|---|
| visiteur (non connecté) | — | l'accueil, les places | aucune |
| `trader@floorlight.test` (« Trader (démo) ») | Apprenant | tableau de bord, Marchés, fiche KO, Trader, Portefeuilles, Agent IA | 5 portefeuilles dont « Concours : Concours de la promotion — décembre 2026 » et « Démonstration du jour », 26 ordres, 2 backtests, 2 parties de scénario, 1 analyse de l'agent, inscrit à 2 concours |
| `analyste@floorlight.test` (« Analyste (démo) ») | Analyste | stress tests, actuariat | 5 stress tests, 1 backtest, 1 partie de scénario, 1 analyse de l'agent |
| `instructeur@floorlight.test` (« Formateur (démo) ») | Formateur | Suivi des apprenants, Arène | le concours « Concours de la promotion — décembre 2026 » (jusqu'au 27/12/2026 à 18:00 UTC, 5 inscrits), une partie de scénario |
| `admin@floorlight.test` (« Admin (démo) ») | Administrateur | utilisateurs, journal d'audit, paramètres de simulation | aucune particulière (2 portefeuilles, 25 ordres, 7 stress tests) |

Relevé du 28/11/2026 par `task demo:check` (à refaire le jour même : il liste les nombres compte par compte). Le compte `debutant@floorlight.test` (« Débutant (démo) », Apprenant) existe aussi ; il n'est pas utilisé dans ce déroulé.

## Captures du candidat EXT-243 (18/12/2026)

Captures de la pile de validation isolée à 1 366 × 768. Le dossier voisin `1280/` contient l'équivalent au format du projecteur.

| Moment | Capture |
|---|---|
| Command Center de l'apprenant | [1 366 × 768](../audit/ext243/captures/1366/apprenant-dashboard.jpg), [1 920 × 1 080](../rapport/captures/20-command-center-1920x1080.jpg) |
| Marchés | [Marchés](../audit/ext243/captures/1366/apprenant-markets.jpg) |
| Fiche d'un instrument | [AAPL](../audit/ext243/captures/1366/apprenant-markets-AAPL.jpg) |
| Trader | [Terminal de trading](../audit/ext243/captures/1366/apprenant-trade.jpg) |
| Portefeuilles | [Mes portefeuilles](../audit/ext243/captures/1366/apprenant-portfolios.jpg) |
| Agent IA | [Agent de trading IA](../audit/ext243/captures/1366/apprenant-ai-agent.jpg) |
| Stress tests | [Stress testing](../audit/ext243/captures/1366/analyste-stress-testing.jpg), [Stress tests publiés](../audit/ext243/captures/1366/analyste-stress-testing-published.jpg) |
| Suivi des apprenants, Arène | [Suivi des apprenants](../audit/ext243/captures/1366/formateur-academy-learners.jpg), [Arène](../audit/ext243/captures/1366/apprenant-arena.jpg) |
| Journal d'audit, paramètres de simulation | [Journal d'audit](../audit/ext243/captures/1366/administrateur-admin-audit-log.jpg), [Paramètres de simulation](../audit/ext243/captures/1366/administrateur-admin-simulation-settings.jpg) |

Le suivi des apprenants est capturé sans la pastille « Démos et essais » : la classe y est vide, comme le dit l'écran ; la démonstration active la pastille.

## Le déroulé

| Minute | Rôle · écran | Ce qu'on clique | Ce qu'on montre | La phrase à dire |
|---|---|---|---|---|
| 0:00 – 1:30 | Visiteur · Accueil `/` | Faire défiler jusqu'au « Résumé des marchés », puis ouvrir « Places boursières du monde » | Le TUNINDEX simulé et la phrase qui dit pourquoi ; « 62 places boursières », les mêmes sur toutes les pages | « Un visiteur ne voit pas les cours de Yahoo : leurs conditions l'interdisent. Le seul indice chiffré ici est simulé, et la page le dit avant le chiffre. » |
| 1:30 – 3:00 ★ | Apprenant · Command Center `/dashboard` | Se connecter avec le compte de l'apprenant ; montrer les cinq zones de gauche à droite, puis survoler l'Horloge des places | Pouls des marchés (régime calculé, quatre indices, Horloge des places), Votre position (capital, P&L, VaR), Radar, Votre prochaine étape (la leçon en cours en premier), Espace d'intelligence | **Un seul écran** : « En cinq secondes : les marchés, mon capital, ce qui demande mon attention, ce que j'explore, ma prochaine étape. Le régime est calculé à partir des mesures, jamais une recommandation ; chaque chiffre dit sa source et sa nature. » |
| 3:00 – 5:00 ★ | Apprenant · Marchés `/markets`, puis fiche `/markets/KO` | Chercher « coca », ouvrir la fiche ; survoler le badge « Réel différé » | La source du cours (Yahoo Finance), l'heure du cours, le retard, la place (New York Stock Exchange) et le lien officiel | **Provenance des prix** : « Chaque valeur dit sa catégorie : officielle, différée, calculée ou simulée. Ici, un cours différé de Yahoo, avec son heure ; une obligation serait « Calculé » à partir de la courbe officielle. » |
| 5:00 – 7:30 ★ | Apprenant · Trader `/trade?symbol=KO` (ou une action d'une place ouverte) | Saisir 20 actions, regarder le feu de risque et le coût estimé, puis acheter | Le feu de risque change **avant** l'envoi ; le coût (fourchette, frais, glissement) et la phrase « D'où viennent ces valeurs » | **Risque avant l'ordre** : « Le contrôle pré-trade se voit avant d'envoyer : exposition, concentration, perte possible. Le même modèle d'exécution sert au backtest et à l'agent. » |
| 7:30 – 8:30 | Apprenant · Portefeuilles `/portfolios` | Ouvrir « Concours : Concours de la promotion — décembre 2026 » (l'autre concours finit le 28/11/2026, son classement est figé) | La position, « Exécution simulée », la VaR 95 % à 1 jour | « La VaR est une perte, toujours avec son niveau et son horizon. » |
| 8:30 – 10:30 ★ | Apprenant · Agent IA `/ai-agent` | Lire l'avertissement ; onglet « Entraînements » : la courbe comparée, puis « Ses limites » ; onglet « Décisions expliquées » : en ouvrir une | « Ne bat pas sa référence sur le test », les quatre limites, l'explication SHAP/LIME d'une décision | **L'IA dit ses limites** : « L'agent est comparé à l'achat conservé, sur une année qu'il n'a jamais vue. Ici, il ne la bat pas, et l'écran le dit d'abord. » |
| 10:30 – 12:00 | Analyste · Stress tests `/stress-testing` | Se reconnecter en analyste ; ouvrir un stress test publié | Banques conventionnelles et islamiques, scénario, ratios avant/après | « Le stress test applique un scénario aux bilans ; les banques non conventionnelles sont les banques islamiques (ADR-003). » |
| 12:00 – 13:30 | Formateur · Suivi des apprenants `/academy/learners`, puis Arène `/arena` | Se reconnecter en formateur ; activer la pastille « Démos et essais » (sans elle, la page compte les seuls apprenants réels : aucun sur cette plateforme) | La classe en un coup d'œil (actifs, en difficulté), le tableau trié par activité, l'export CSV ; un concours et son classement ajusté au risque | « Le formateur voit qui décroche ; le classement de l'Arène pénalise le risque pris, pas seulement le gain. » |
| 13:30 – 15:00 | Administrateur · Journal d'audit `/admin/audit-log`, puis Paramètres de simulation | Se reconnecter en administrateur ; « Vérifier l'intégrité » | Le journal en ajout seul, chaîné ; le mode du moteur (Réel différé) | « Chaque action sensible est inscrite dans un journal chaîné : une ligne modifiée casse la chaîne. » Ne pas changer le mode en direct. |

## Si quelque chose ne va pas

- **Un ordre reste « en attente »** : sa place est fermée (les horaires sont appliqués). Montrer l'ordre comme tel (« il partira à l'ouverture ») ou choisir une action d'une place ouverte (carte « Marchés ouverts » en haut).
- **« Le service a mis trop de temps à répondre »** : la machine est chargée. Cliquer « Réessayer » ; fermer les autres applications. La session ne se ferme plus pour autant (correctif V-16).
- **Le tunnel ne répond plus** : continuer sur `https://localhost:5443` projeté ; en dernier recours, la vidéo `docs/rapport/demo.webm`.

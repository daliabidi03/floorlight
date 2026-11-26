# Floorlight — Scénario de la démonstration (15 minutes)

> Pour l'étudiant, le jour de la soutenance. Avant : la [liste de contrôle](checklist-avant-soutenance.md) et `task demo:check` (« prêt »). Mot de passe des comptes : `DEMO_ACCOUNTS_PASSWORD` dans `.env`, jamais affiché ni dit.
>
> Fil conducteur : **chaque chiffre dit d'où il vient, le risque se voit avant l'ordre, l'IA dit ses limites.** Ce sont les trois moments forts (★).

## Les comptes et les données utilisées

| Compte | Rôle | Ce qu'on montre avec | Données nécessaires (vérifiées par `task demo:check`) |
|---|---|---|---|
| visiteur (non connecté) | — | l'accueil, les places | aucune |
| `trader@floorlight.test` | Trader (« Apprenant ») | tableau de bord, Marchés, fiche KO, Trader, Portefeuilles, Agent IA | 4 portefeuilles dont « Concours : Concours de la promotion », 25 ordres, 2 backtests, 1 analyse de l'agent, inscrit à un concours |
| `analyste@floorlight.test` | Analyste | stress tests, actuariat | 4 stress tests, 1 backtest |
| `instructeur@floorlight.test` | Formateur | Suivi des apprenants, Arène | 2 concours (« Concours de la promotion » jusqu'au 28/11/2026, « Concours de démonstration » jusqu'au 04/12/2026), une partie de scénario |
| `admin@floorlight.test` | Administrateur | utilisateurs, journal d'audit, paramètres de simulation | aucune particulière |

Relevé du 25/11/2026 (à refaire le jour même avec `task demo:check`, qui liste les nombres compte par compte).

## Le déroulé

| Minute | Rôle · écran | Ce qu'on clique | Ce qu'on montre | La phrase à dire |
|---|---|---|---|---|
| 0:00 – 1:30 | Visiteur · Accueil `/` | Faire défiler jusqu'au « Résumé des marchés », puis ouvrir « Places boursières du monde » | Le TUNINDEX simulé et la phrase qui dit pourquoi ; « 62 places boursières », les mêmes sur toutes les pages | « Un visiteur ne voit pas les cours de Yahoo : leurs conditions l'interdisent. Le seul indice chiffré ici est simulé, et la page le dit avant le chiffre. » |
| 1:30 – 3:00 | Trader · Tableau de bord `/dashboard` | Se connecter en trader | « Où en suis-je ? » (Académie, Salle des jeux, Arène), capital virtuel, P&L, score de risque | « Tout ce qui est affiché vient de l'API ; rien n'est codé en dur. L'argent est virtuel, les prix sont réels différés. » |
| 3:00 – 5:00 ★ | Trader · Marchés `/markets`, puis fiche `/markets/KO` | Chercher « coca », ouvrir la fiche ; survoler le badge « Réel différé » | La source du cours (Yahoo Finance), l'heure du cours, le retard, la place (New York Stock Exchange) et le lien officiel | **Provenance des prix** : « Chaque valeur dit sa catégorie : officielle, différée, calculée ou simulée. Ici, un cours différé de Yahoo, avec son heure ; une obligation serait « Calculé » à partir de la courbe officielle. » |
| 5:00 – 7:30 ★ | Trader · Trader `/trade?symbol=KO` (ou une action d'une place ouverte) | Saisir 20 actions, regarder le feu de risque et le coût estimé, puis acheter | Le feu de risque change **avant** l'envoi ; le coût (fourchette, frais, glissement) et la phrase « D'où viennent ces valeurs » | **Risque avant l'ordre** : « Le contrôle pré-trade se voit avant d'envoyer : exposition, concentration, perte possible. Le même modèle d'exécution sert au backtest et à l'agent. » |
| 7:30 – 8:30 | Trader · Portefeuilles `/portfolios` | Ouvrir le portefeuille du concours | La position, « Exécution simulée », la VaR 95 % à 1 jour | « La VaR est une perte, toujours avec son niveau et son horizon. » |
| 8:30 – 10:30 ★ | Trader · Agent IA `/ai-agent` | Lire l'avertissement, la courbe comparée, puis « Ses limites » ; ouvrir une décision expliquée | « Ne bat pas sa référence sur le test », les quatre limites, l'explication SHAP/LIME d'une décision | **L'IA dit ses limites** : « L'agent est comparé à l'achat conservé, sur une année qu'il n'a jamais vue. Ici, il ne la bat pas, et l'écran le dit d'abord. » |
| 10:30 – 12:00 | Analyste · Stress tests `/stress-testing` | Se reconnecter en analyste ; ouvrir un stress test publié | Banques conventionnelles et islamiques, scénario, ratios avant/après | « Le stress test applique un scénario aux bilans ; les banques non conventionnelles sont les banques islamiques (ADR-003). » |
| 12:00 – 13:30 | Formateur · Suivi des apprenants `/academy/learners`, puis Arène `/arena` | Se reconnecter en formateur | La classe en un coup d'œil (actifs, en difficulté), le tableau trié par activité, l'export CSV ; un concours et son classement ajusté au risque | « Le formateur voit qui décroche ; le classement de l'Arène pénalise le risque pris, pas seulement le gain. » |
| 13:30 – 15:00 | Administrateur · Journal d'audit `/admin/audit-log`, puis Paramètres de simulation | Se reconnecter en administrateur ; « Vérifier l'intégrité » | Le journal en ajout seul, chaîné ; le mode du moteur (Réel différé) | « Chaque action sensible est inscrite dans un journal chaîné : une ligne modifiée casse la chaîne. » Ne pas changer le mode en direct. |

## Si quelque chose ne va pas

- **Un ordre reste « en attente »** : sa place est fermée (les horaires sont appliqués). Montrer l'ordre comme tel (« il partira à l'ouverture ») ou choisir une action d'une place ouverte (carte « Marchés ouverts » en haut).
- **« Le service a mis trop de temps à répondre »** : la machine est chargée. Cliquer « Réessayer » ; fermer les autres applications. La session ne se ferme plus pour autant (correctif V-16).
- **Le tunnel ne répond plus** : continuer sur `https://localhost:5443` projeté ; en dernier recours, la vidéo `docs/rapport/demo.webm`.

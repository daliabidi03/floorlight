# ADR-017 — Clients de démonstration rejoués aux prix réels (étape E)

- **Statut :** accepté le 30/10/2026 (demande de l'utilisateur, nouvelle feuille de route, étape E ; choix techniques en autonomie). Le point D6, retirer plutôt qu'effacer, a été **validé par l'utilisateur le 31/10/2026**.
- **Exigences :** CTX-01, ADM-09, ADM-11, TRD-01, TRD-02, RSK-03, RSK-04, SEC-04, règle d'or 6.
- **Documents liés :**
  - [ADR-002](ADR-002-architecture.md) D7 : modèle d'exécution unique ;
  - [ADR-005](ADR-005-securite-identite-audit.md) : comptes, jetons, journal d'audit chaîné ;
  - [ADR-012](ADR-012-trading-portefeuille-risque.md) : ordres, protections, limites et veille du risque ;
  - [ADR-016](ADR-016-catalogue-de-500-instruments.md) : catalogue, historique réel.

## Contexte

L'utilisateur demande un générateur de clients de démonstration, `task seed:demo` :
- en développement uniquement, rejouable et réinitialisable ;
- au moins 200 comptes clients (rôle TRADER, type client, CTX-01) aux profils variés : prudent, actif, débutant, spéculatif, diversifié ;
- 6 mois d'historique réaliste : portefeuilles dans plusieurs devises, ordres de tous types, positions ouvertes et fermées, alertes ;
- exécutés aux prix historiques réels, avec le même modèle d'exécution que le trading manuel (aucun raccourci) ;
- étiquetés « Démonstration », jamais appliqués en production.

La difficulté : sur la plateforme, un ordre lit l'heure, le dernier cours et le taux de change du moment, et market-engine le juge à son heure à lui. Rejouer six mois demande de faire vivre tout ce chemin à des instants passés, sans en écrire un second.

## D1 — Un processus core-api à part, au profil `demo-replay`

Le rejeu ne tourne pas dans le core-api qui sert la plateforme. `task seed:demo` :
1. arrête le core-api de la plateforme ;
2. lance la même image avec le profil Spring `demo-replay` (`docker compose run`) ;
3. redémarre le core-api, même si le rejeu échoue (`defer`).

Dans ce profil, et seulement là :
- **l'horloge** (`Clock`) est celle du rejeu (`ReplayClock`). Ordres, jetons, audit, expirations et veille du risque lisent l'heure rejouée ;
- **les cours réels** n'entrent pas : l'abonnement Redis aux cotations, la relecture des dernières cotations au démarrage et la publication des instruments suivis sont coupés ;
- **les cours rejoués** entrent par la même porte que ceux de market-engine (`ReplayedQuotes` → événement `QuoteReceived`) : cache, ordres en attente, protections, avec la source « Rejeu historique » ;
- **les tâches de fond** (mesures de risque après exécution, évaluation des ordres en attente) se font dans le fil appelant. Le rejeu ne passe à l'instant suivant qu'une fois tout jugé : le résultat ne dépend pas de la vitesse de la machine.

Pourquoi un processus à part plutôt qu'un contexte propre au fil dans le core-api en marche : les mesures de risque et les ordres en attente tournent sur d'autres fils, et le core-api en marche reçoit les vrais cours. Un ordre rejoué « en juin » aurait pu être exécuté par un cours d'aujourd'hui.

## D2 — Aucun raccourci : l'API, le modèle d'exécution, l'audit

- **Chaque client passe par l'API HTTP** de ce processus, avec son propre jeton, comme l'écran Trader : ouverture de portefeuille, limites de risque, ordres (clé d'idempotence comprise), protections, annulations. Mêmes contrôles, mêmes refus, même audit.
- **market-engine juge chaque ordre à son instant passé.** La simulation d'exécution reçoit `at` : la séance et la clôture d'un ordre « jour » sont jugées à cet instant, avec les vrais horaires de la place. Un `at` dans le futur est refusé.
- **Le risque ne voit que le passé.** Le calcul du risque reçoit `asOf` (le jour rejoué) : seules les clôtures d'avant ce jour comptent (VaR, limite `MAX_DAILY_VAR`, revues après exécution). Sans cela, la veille du 3 juin aurait utilisé des clôtures d'octobre : de l'anticipation.
- Sur la plateforme, `at` et `asOf` sont absents : rien ne change. Le port `ReplayedInstant` (module `shared`) est vide hors du rejeu.
- **Fin de chaque journée rejouée** : expiration des ordres « jour » (`DayOrderExpiry`) et veille du risque (`MarketRiskWatch`), les mêmes que la plateforme fait toutes les 30 s et chaque minute.

## D3 — Les prix historiques réels, jamais synthétiques

- market-engine sert `GET /internal/v1/history/real-daily?from=&to=` : les séances réelles (bougie journalière, source, ouverture et clôture en UTC, pause de midi comprise) des instruments négociables bien couverts.
- **Bien couvert** : un prix réel pour au moins 90 % des séances que le calendrier de sa place prévoit sur la période (`domain/real_history.py`). Un historique synthétique n'est jamais servi.
- Sur les 6 derniers mois, au 30/10/2026 : **58 instruments**, dont 7 obligations calculées sur les courbes officielles et les paires USD/TND et EUR/TND (sources `YAHOO_FINANCE`, `COMPUTED_FROM_CURVE`). Les 1 020 instruments ajoutés à l'étape D n'ont qu'un historique synthétique ; ils ne sont pas négociés par les clients de démonstration.
- **Quatre cotations par séance** (`SessionTicks`) : l'ouverture (une minute après la cloche), les deux extrêmes au tiers et aux deux tiers de la séance, la clôture (une minute avant la fin).
  - La bougie journalière ne dit pas dans quel ordre le plus haut et le plus bas ont été atteints. Une journée de hausse passe d'abord par son plus bas, une journée de baisse d'abord par son plus haut. C'est la règle usuelle des backtests sur bougies journalières.
  - Les ordres limite, stop et les protections se déclenchent donc sur les vrais extrêmes de la journée.

## D4 — Profils, décisions et graine fixe

| Profil | Clients sur 200 | Agit un jour sur… | Capital par portefeuille | Classes | Devises | Protège ses achats |
|---|---|---|---|---|---|---|
| Prudent | 50 | 12 | 50 000 à 200 000 | actions, obligations | EUR, TND | 7 fois sur 10, et se fixe des limites (15 % par instrument, 70 % en actions) |
| Actif | 40 | 2 | 20 000 à 100 000 | actions, matières premières | USD | 3 fois sur 10 |
| Débutant | 50 | 8 | 2 000 à 10 000 | actions | TND, EUR | rarement |
| Spéculatif | 20 | 1,7 | 10 000 à 50 000 | actions, matières premières, devises | USD | 1 fois sur 2, souvent par stop suiveur |
| Diversifié | 40 | 10 | 50 000 à 150 000 | toutes | USD, EUR, TND | 2 fois sur 10 |

- **Décisions** (`DemoTrader`) : vendre une position en séance, en tout ou en moitié, ou acheter un instrument en séance de ses classes.
  - Types d'ordres selon le profil : au marché, limite (0,5 à 2 % sous le cours), stop (au-dessus), stop-limite.
  - Validité : la journée, ou jusqu'à annulation une fois sur trois.
  - Taille : une part de la valeur du portefeuille, jamais plus que les liquidités moins 5 %.
  - Chaque soir, un client sur cinq annule parfois ses ordres en attente depuis plus de 10 jours.
- **Clients tunisiens** : des portefeuilles en dinars achètent en euros ou en dollars, convertis au cours réel par la plateforme.
- **Arrivées** : les clients s'inscrivent pendant les 20 premiers jours de bourse rejoués, la veille de leur première séance.
- **Graine fixe** (2026 par défaut) : un générateur par client (`SplittableRandom`). Le même rejeu donne les mêmes décisions.
- Réglages : `task seed:demo CLIENTS=20 MONTHS=2 SEED=7`.

## D5 — Étiquetés « Démonstration », jamais en production

- **Comptes** : `users.is_demo` et `users.demo_cohort` (migrations V29, V30) ; e-mails du domaine réservé `.test` (`demo-c1-001@clients.floorlight.test`) ; noms « Démo Prudent 001 ».
- **Interface** : badge « Démonstration » (terme `demo-data` du glossaire central, V31) dans la liste « Utilisateurs & rôles », le menu du compte et le profil.
- **Statistiques** : les écrans d'administration (ADM-09, ADM-11) séparent les clients de démonstration des vrais.
- **Jamais en production**, trois garde-fous :
  1. le profil `demo-replay` n'est lancé que par la tâche ;
  2. son lanceur refuse de tourner si `APP_ENV` n'est pas `development` ;
  3. la création d'un client de démonstration le refuse aussi.
- Le mot de passe des comptes est `DEMO_ACCOUNTS_PASSWORD` (jamais dans le code) : on peut se connecter comme un client de démonstration pour voir ses écrans.

## D6 — Réinitialiser, c'est retirer une cohorte, sans rien effacer

Les exécutions, les mouvements de liquidités, les mesures de risque et le journal d'audit sont **en ajout seul** : des déclencheurs refusent toute suppression (SEC-04). Effacer les clients de démonstration demanderait de percer ces protections dans le schéma de production.

Ce n'est pas fait. Retirer les clients actifs (`task seed:demo:reset`, et au début de chaque `task seed:demo`) :
1. chaque client annule ses ordres en attente et lève ses protections, par l'API, comme il le ferait lui-même ;
2. son compte est désactivé et ses sessions fermées ;
3. le retrait est inscrit au journal d'audit.

Leur historique reste, étiqueté « Démonstration » et rangé dans sa cohorte. Un nouveau rejeu crée une cohorte neuve (`demo-c2-…`).

**Décision de l'utilisateur (31/10/2026)** : la réinitialisation par désactivation est validée ; aucune exception aux déclencheurs n'est ajoutée.

**Option écartée** : une exception aux déclencheurs pour les seules lignes de démonstration, activée par un réglage de transaction. Elle permettrait d'effacer vraiment, au prix d'une porte dans un contrôle d'intégrité.

## D7 — Journal d'audit daté du passé rejoué

Les actions des clients de démonstration (inscription, portefeuilles, ordres, exécutions, protections) sont auditées par le chemin normal, à leur instant rejoué : la chaîne de hachage reste vérifiable, elle n'exige pas des dates croissantes. Les entrées se répartissent ainsi sur six mois, ce que le partitionnement mensuel du journal (ADR-018) met à l'épreuve. Le rejeu inscrit aussi « Clients de démonstration générés » et « Clients de démonstration retirés ».

## D8 — Deux corrections faites en chemin

- **Dates des jetons jugées à l'horloge de l'application.** Le validateur des jetons JWT prenait l'heure du système ; il prend maintenant l'horloge de l'application, celle qui émet les jetons. Sur la plateforme, c'est la même ; les tests et le rejeu la remplacent.
- **Exécuteur des e-mails demandé par son nom.** `SmtpIdentityMailer` prenait « le » `TaskExecutor` trouvé par Spring. Le résultat dépendait des autres exécuteurs présents, et le processus de rejeu ne démarrait pas. Il a maintenant un fil à lui, `identityMailExecutor`, qui ne prend plus ni l'ordonnanceur ni les fils des WebSocket.

## Conséquences

- **Mesuré sur le poste de développement, le 30/10/2026** : `task seed:demo` (200 clients, graine 2026) en **40 minutes**, avec la progression jour par jour dans le journal du processus.

  | Résultat | Valeur |
  |---|---|
  | Jours de bourse rejoués | 131, du 29/04 au 28/10/2026 |
  | Portefeuilles | 317 (109 en TND, 108 en EUR, 100 en USD) |
  | Ordres acceptés | 5 126, de tous types et dans tous les états (exécutés, en attente, expirés, annulés, refusés) |
  | Refusés par la plateforme | 29 |
  | Annulés par les clients | 194 |
  | Positions | 1 086 ouvertes, 1 028 fermées |
  | Protections | 1 110 |
  | Alertes de risque | 119 (poids d'une position, d'une classe, d'une devise, VaR) |

  Le journal d'audit compte de 1 500 à 2 200 entrées par mois rejoué.
- **Défaut trouvé par le rejeu et corrigé** : un second achat protégé sur la même position était refusé (409 « conflit ») au lieu de remplacer la protection. Hibernate écrivait la nouvelle protection avant la clôture de l'ancienne, et l'index « une seule vivante » la refusait. L'ancienne est maintenant écrite d'abord (`ProtectionsIntegrationTest`).
- Après le rejeu, le core-api de la plateforme redémarre : les ordres encore en attente des clients de démonstration vivent alors aux vrais cours, comme ceux de n'importe quel client.
- Le core-api de la plateforme est arrêté pendant le rejeu : l'interface affiche ses écrans d'erreur, comme pour toute panne de service.
- Tests :
  - `SessionTicksTest`, `DemoTraderTest`, `DemoClientPlanTest`, `ReplayedRatesTest`, `DemoInstrumentTest` ;
  - `DemoReplayIntegrationTest` : rejeu par l'API sur un vrai PostgreSQL, prix d'exécution exacts, retrait ;
  - côté market-engine, `test_real_history.py`, `test_real_history_integration.py`, l'instant passé de `test_executions_integration.py` et la date d'arrêt de `test_risk_integration.py` ;
  - `MarketEngineExecutionModelTest` et `MarketEngineRiskCalculatorTest` (champs `at` et `asOf`).

# ADR-021 — Stratégies et backtesting, calculs longs (Phase 5)

- **Statut :** accepté le 31/10/2026 (tranches 5a et 5b ; complété par la tranche 5c).
- **Exigences concernées :**
  - ANA-03 (backtesting sans biais d'anticipation, même modèle de frais que TRD-02) ;
  - ANA-04 (bibliothèque, paramètres modifiables, constructeur sans code) ;
  - ANA-05 (au moins 4 stratégies comparées : courbes superposées, tableau de mesures) ;
  - UI-09 (« Mes analyses », tranche 5c) ;
  - NFR-01 (calculs longs en jobs asynchrones, avec progression).
- **Liens :**
  - [ADR-002 D7 et D8](ADR-002-architecture.md) : modèle d'exécution unique, calculs longs ;
  - [ADR-012](ADR-012-trading-portefeuille-risque.md) : paramètres d'exécution versionnés ;
  - [ADR-019 D7](ADR-019-console-d-administration.md) : graphiques et palette ;
  - formules F-STR-01 à F-STR-03 et F-RSK-01, F-RSK-05, F-RSK-06 dans [formules.md](../formules.md).

## D1 — Le moteur dans market-engine, avec le modèle d'exécution du trading manuel

- **Domaine pur** : `app/domain/backtest/` (règles, bibliothèque, moteur, mesures), sans base ni réseau.
- **Même modèle** : chaque exécution appelle `simulate_execution` (`libs/execution-model`) avec les **paramètres du moment** de la classe d'actif de l'instrument, sa volatilité et son volume quotidien, lus par `ExecutionService.context_of` : exactement ce qui sert à un ordre du trading manuel.
  - La version du modèle et celle des paramètres sont enregistrées avec chaque résultat.
- **Historique** : la série journalière `HISTORICAL` de l'instrument (réelle si elle a été importée, sinon synthétique). Le résultat cite ses sources et porte le badge « Synthétique » si une seule séance l'est (règle d'or 6).
- **Devise** : capital, valeurs et frais dans la devise de cotation de l'instrument ; aucune conversion.

## D2 — Aucun biais d'anticipation, prouvé par trois tests

- **Règle du moteur** : la stratégie décide à la **clôture** de la séance $t$, avec les seules valeurs connues jusqu'à $t$ ; son ordre s'exécute à l'**ouverture** de $t+1$ (F-STR-03).
- **Garde** : une règle ne lit une série qu'à travers `PastSeries`, dont le curseur est le jour de la décision. Une lecture après ce jour lève `LookAheadError` et arrête le backtest.
- **Tests** (`tests/domain/backtest/test_look_ahead.py`) :
  1. pour chaque stratégie de la bibliothèque, sur des historiques et des futurs tirés au hasard (hypothesis) : jusqu'à la séance $k - 1$, valeurs et exécutions sont **les mêmes**, que l'on connaisse ou non les cours suivants ;
  2. ce contrôle **échoue** quand un indicateur triche (il lit le cours du surlendemain) : c'est le test obligatoire « qui échoue si une stratégie utilise une donnée future » ;
  3. une règle qui demande le lendemain lève `LookAheadError` ; chaque indicateur est causal (sa valeur du jour $t$ est la même, que l'on connaisse ou non la suite).
- **Backtest vérifié à la main** : achat-conservation sur 4 séances, chaque montant calculé à la main (`test_hand_calculated.py`, F-STR-03).

## D3 — Une stratégie = des règles ; la bibliothèque = des réglages de ces règles

- **Règles** : conditions d'entrée et de sortie (au plus 4 chacune, toutes ou au moins une), chacune « opérande, comparaison, opérande » :
  - opérandes : cours de clôture, moyennes simple et exponentielle, RSI, momentum, bandes de Bollinger, nombre fixe ;
  - comparaisons : au-dessus, au-dessous, croise vers le haut, croise vers le bas ;
  - stop-loss et take-profit en fraction du prix moyen d'entrée.
- **Bibliothèque** (ANA-04) : achat-conservation (la référence, CLAUDE.md §10), croisement de moyennes mobiles, RSI (survente / surachat), momentum, retour à la moyenne (bande basse de Bollinger, sortie à la moyenne). Chacune est écrite avec ces règles, avec ses paramètres et leurs bornes.
- Le constructeur sans code (tranche 5b) produira les mêmes règles : un seul moteur, un seul format enregistré.
- **Bornes vérifiées par le serveur** (422 expliqué), et rappelées par l'interface (curseurs bornés).

## D4 — Mesures

- Celles du risque d'un portefeuille, sur la courbe de valeur : rendement, volatilité annualisée, Sharpe, drawdown maximal (F-RSK-01, F-RSK-05, F-RSK-06) ; plus le rendement annualisé composé (F-STR-02), le nombre de transactions, les frais de courtage et le coût de la fourchette et de l'impact, séparés.
- **Sharpe avec un taux sans risque nul** : le taux du jour serait une donnée que la période testée ne connaissait pas, et un même taux pour toutes les stratégies ne change pas leur classement. L'écran le dit.

## D5 — Hypothèses du moteur (dites à l'écran et dans F-STR-03)

- Position longue seulement ; tout le capital disponible investi, en lots entiers, frais compris.
- Un achat limité par le volume quotidien (F-TRD-07) n'est pas complété les jours suivants.
- Stop-loss et take-profit jugés à la clôture, exécutés à l'ouverture suivante.
- Achat-conservation : une seule entrée, le lendemain de la première séance.
- La dernière séance ne décide plus rien ; une position encore ouverte reste valorisée au dernier cours.
- Ni dividendes, ni intérêts sur les liquidités, ni frais de garde.

## D6 — Calculs longs : `libs/jobs`, réutilisé tel quel par ai-service et risk-lab

- **Paquet du dépôt `libs/jobs`** : la table `jobs` du schéma du service (même définition dans chaque service, migration 0029 pour market-engine), `JobRepository`, `JobWorker`, `RedisJobEvents`.
- **Parcours** (ADR-002 D8) :
  1. `POST /api/v1/market/backtests` vérifie la demande (instrument négociable, période dans l'historique, stratégies et paramètres), puis répond `202` avec le job et l'en-tête `Location` ;
  2. le worker `market-jobs` (même image, autre conteneur) prend le job avec `FOR UPDATE SKIP LOCKED` : plusieurs workers peuvent tourner sans prendre deux fois le même ;
  3. chaque étape (par pas de 2 %) est écrite en base (avancement et battement de cœur) et publiée sur Redis `jobs.events` ;
  4. core-api (module `jobs`) la relaie au seul propriétaire sur `/user/queue/jobs` ; l'écran relit aussi le job toutes les 2 secondes, au cas où le WebSocket manquerait.
- **Annulation** : immédiate pour un job en attente, au point d'avancement suivant pour un job en cours.
- **Interrompu** : un job en cours sans battement de cœur depuis 2 minutes passe « échoué » avec une explication, et peut être relancé.
- **Erreurs** : prévues (historique trop court…) expliquées à l'utilisateur ; inattendues journalisées, et un message neutre est montré.
- Le message publié ne porte ni paramètres ni résultats : l'écran relit le job et le résultat par l'API, avec les droits de l'utilisateur.

## D7 — Résultats enregistrés, rouvrables

- Table `backtests` (migration 0029) : une ligne par backtest ; ses stratégies (règles, mesures, courbe de valeur, exécutions) en JSON, écrites et lues d'un bloc.
- Seul le propriétaire lit un backtest ou un job : pour tout autre, il n'existe pas (404).
- La liste (« Mes analyses », tranche 5c) lit noms et rendements dans le JSON par PostgreSQL, sans relire les courbes.

## D8 — Écran « Stratégies »

- Formulaire : instrument (recherche du catalogue, négociables seulement), période dans son historique (route `GET /instruments/{symbol}/history-range`), capital, de 1 à 6 stratégies. Quatre sont proposées d'emblée, la référence en premier.
- **Au plus 6 stratégies** : la limite de docs/02 §3 pour un graphique (« 6 séries maximum »), et la palette Okabe-Ito n'a que 6 couleurs.
- Progression : composant partagé `JobProgress` (barre qui avance en douceur, étape en toutes lettres, annulation, `progressbar` lu aux lecteurs d'écran).
- L'adresse garde le job suivi (`?job=`), puis le résultat (`?backtest=`) : un rechargement reprend où l'on en était.
- Résultat : courbes superposées (`LineChart`), phrase « À retenir » qui compare la meilleure stratégie à l'achat-conservation, tableau des mesures (triable, export CSV), tableau des valeurs séance par séance (export CSV), sources et hypothèses.
- **Graphique** (skill dataviz) :
  - les couleurs de docs/02 §3, dans leur ordre ; chaque courbe a aussi son tracé de tirets, et la légende le même trait : la couleur n'est jamais le seul signal ;
  - nom au bout des courbes jusqu'à 4 séries ; réticule et infobulle au survol et au clavier ; tableau des données ;
  - les courbes se dessinent de gauche à droite (`ChartReveal`, système de mouvement de l'étape 2).
- **Palette vérifiée au validateur** :
  - thème clair : tout passe ; avertissements « couleurs proches pour les daltoniens » (ΔE 7,6 entre `#CC79A7` et `#009E73`) et « contraste sous 3:1 » (`#56B4E9`, `#E69F00`). Ces deux avertissements imposent un second encodage : tirets, légende, noms au bout des courbes et tableau sont là ;
  - thème sombre : trois couleurs sortaient de la bande de luminosité, comme constaté en E3 (ADR-019 D7). Depuis le 31/10/2026, le thème sombre a ses pas sombres (décision de l'utilisateur, ADR-019 D7) : toutes les vérifications passent.
- Glossaire central (EXT-08, V36) : backtest, biais d'anticipation, courbe de valeur, achat-conservation, croisement de moyennes mobiles, momentum, retour à la moyenne, rendement annualisé.

## D9 — Constructeur sans code (tranche 5b)

- **Une stratégie demandée est l'une ou l'autre** : de la bibliothèque (`templateId`, `parameters`) ou construite (`name`, `rules`). Les deux à la fois, ou aucune : 400.
- **Mêmes règles, mêmes bornes** : les règles construites sont vérifiées par le domaine (`backtest/rules.py`), comme celles de la bibliothèque ; hors bornes, 422 avec l'explication (« Moyenne mobile simple : période entre 2 et 250 séances »). Une stratégie construite a au moins une condition d'entrée : sans elle, ce serait l'achat-conservation de la bibliothèque.
- **Les règles en français, rédigées une seule fois, en Python** (`backtest/description.py`) :
  - dans le constructeur, pendant la saisie : `POST /api/v1/market/strategy-rules/check` vérifie et décrit les règles, 350 ms après la dernière frappe ;
  - avec le résultat : carte « Règles de chaque stratégie » ;
  - dans l'export PDF de la tranche 5c, sans seconde rédaction côté interface.
- **Point de départ** : chaque stratégie de la bibliothèque donne ses règles par défaut ; le constructeur peut en partir.
- **Unités d'un nombre fixe**, selon ce à quoi il est comparé : un momentum en % (saisi 5, envoyé 0,05), un RSI en points (0 à 100), le reste dans la devise de l'instrument. Stop-loss et take-profit se saisissent en %.
- **Interface** : chaque condition en cours d'édition a un identifiant stable, jamais envoyé : retirer une condition ne mélange pas les valeurs saisies des autres.

## D10 — « Mes analyses » et exports (tranche 5c, UI-09)

- **Rapport PDF rédigé par le serveur** (`GET /api/v1/market/backtests/{backtestId}/report.pdf`, propriétaire seul, 404 sinon) avec ReportLab : sources (nom, licence, date de récupération), méthode et hypothèses, courbes (mêmes couleurs et mêmes tirets qu'à l'écran, légende), mesures côte à côte (meilleure valeur en gras), règles de chaque stratégie en français (`describe_rules`, la rédaction unique de D9), avertissement « simulation éducative ». Vrai texte et métadonnées : un lecteur d'écran le lit, une recherche le trouve. Nombres en fr-FR, arrondis comme à l'écran (au plus proche, moitié loin de zéro ; jamais « -0,0 % ») ; l'espace fine insécable devient une espace insécable, que les polices standard du PDF savent écrire.
- **Le navigateur télécharge le fichier** par `fetchFile` (même session et même renouvellement du jeton que le client généré, type de contenu vérifié), jamais par un lien direct sans jeton.
- **Écran « Mes analyses »** (`/my-analyses`) : liste de mes backtests (rouvrir, rapport PDF, export CSV de la liste) ; comparaison de 2 à 4 backtests cochés, nommés A à D dans l'ordre du choix. La sélection est un état de l'écran (une case se coche dès le clic) que l'adresse suit (`?compare=`) : un rechargement la garde ; la faire suivre l'adresse seule décochait la case le temps de la navigation. Au départ, la meilleure stratégie de chaque backtest ; jusqu'à 6 courbes (une par couleur).
- **Base 100** (F-STR-04) : des capitaux différents se comparent ; une courbe n'a pas de valeur hors de sa période. Des périodes différentes sont signalées ; à devise ou capital différents, les montants sont donnés mais seuls les rendements et les risques désignent une meilleure valeur.
- **Meilleure valeur à la précision affichée** (centime, dixième de %, centième), à l'écran et dans le PDF : deux valeurs écrites pareil sont à égalité.
- **Exports CSV** : nombres à la virgule décimale (`csvDecimal`), comme les autres tableaux de la plateforme ; la liste garde à part l'instrument, la devise et les dates (`csvOnlyColumns`), que l'écran regroupe.
- **Les autres résultats** (prédictions, décisions de l'agent, stress tests, études actuarielles) rejoindront la page avec les Phases 7 à 9 ; la page le dit, sans données factices.

## D11 — Protections communes d'un backtest (B3)

- Le formulaire a une section « Protections » : un stop-loss et un take-profit, en %, pour tout le backtest (`stopLoss`, `takeProfit` de `POST /api/v1/market/backtests`, en fraction).
- Options : (a) les régler stratégie par stratégie, dans le constructeur (D9) ; (b) une valeur commune, appliquée à chaque stratégie ; (c) une valeur commune qui remplace celles des stratégies.
- **Choix : (b)**, dans le domaine (`rules.py::with_common_protections`) :
  - une stratégie qui a ses propres protections les garde : sa règle, réglée exprès, prime ;
  - l'achat-conservation n'en reçoit jamais : c'est la référence de toute comparaison (CLAUDE.md §10, « Référence d'abord ») et doit rester telle quelle.
- Bornes de toute protection : de 0,5 % à 90 % (`MIN_PROTECTION`, `MAX_PROTECTION`). Hors bornes, 422 avec l'explication (Pydantic à l'entrée, `INVALID_PROTECTION` dans le domaine).
- La règle de déclenchement est celle de F-STR-03 : jugée à la clôture sur le prix moyen d'entrée, vente le lendemain.

## Écartés

- **Calculer dans core-api (Java)** : le modèle d'exécution unique est en Python (ADR-002 D7) ; le réécrire serait le dupliquer.
- **Backtest synchrone dans la requête** : plusieurs secondes de calcul bloqueraient un processus de l'API ; NFR-01 demande un job.
- **Celery** : écarté par ADR-002 D8 (la table `jobs` suffit et se lit en 50 lignes).
- **Lightweight Charts pour les courbes** : bien pour un cours, mais ni lecture au clavier ni tableau des données ; le composant SVG suit les mêmes règles que ceux de la console (ADR-019 D7). ECharts reste prévu pour les cartes de chaleur et l'XAI.
- **Exécuter au cours de clôture qui a déclenché le signal** : c'est le biais d'anticipation le plus courant ; le moteur exécute à l'ouverture suivante.
- **PDF imprimé par le navigateur** (`window.print`) : rendu différent d'un navigateur à l'autre, pas de métadonnées, et le texte des règles aurait dû être rédigé une seconde fois côté interface. **WeasyPrint** : dépend de bibliothèques système (Pango) dans l'image ; ReportLab est en Python pur.
- **Comparer des backtests en valeur** : des capitaux différents rendraient les courbes incomparables ; la base 100 les ramène au même départ.

## Conséquences

- ai-service et risk-lab ajouteront la même table `jobs` et un worker `libs/jobs` en Phases 7 à 9.
- « Mes analyses » accueillera les résultats d'ai-service et de risk-lab (Phases 7 à 9), avec le même schéma : liste, rouvrir, comparer, exporter (UI-09 se termine alors).
- Un nouveau conteneur, `market-jobs`, à reconstruire avec les autres images de market-engine.

# ADR-028 — IA des marchés et XAI (Phase 7)

- **Statut :** accepté le 03/11/2026.
- **Exigences concernées :** OBJ-07, IA-00, IA-PRD-01 à 04, IA-AGT-01 à 04, IA-SNT-01 à 03, XAI-00, XAI-INT-01 à 04, XAI-VIS-01 à 05, ADM-04, ADM-07, UI-09, NFR-09 ; CLAUDE.md §10 (référence d'abord, walk-forward, reproductibilité, affichage d'une prédiction).
- **Liens :**
  - [ADR-002](ADR-002-architecture.md) D2 (routage), D7 (modèle d'exécution unique), D8 (jobs et worker) ;
  - [ADR-020](ADR-020-jeux-de-donnees.md) D6 (historique Yahoo autorisé en local, `TrainingDataSource`), D7 (sentiment en français) ;
  - [ADR-021](ADR-021-strategies-et-backtesting.md) (moteur de backtest sans biais d'anticipation, références).

## Contexte

ai-service n'est encore qu'un squelette (santé, accès). La phase demande des modèles entraînés, comparés à une référence, expliqués, visibles à l'écran et gérés par l'administrateur. Tout tourne sur le poste et en CI, sans GPU ni service payant.

## D1 — Tranches verticales

| Tranche | Contenu | Exigences |
|---|---|---|
| 7a | socle : données d'entraînement, jobs, MLflow ; prédiction de tendance (naïf, ARIMA, XGBoost, LSTM) en walk-forward, intervalle, SHAP et LIME, composant `ExplainCard` ; fiche actif, « Mes analyses » ; « Modèles IA » (versions, métriques, activation, ré-entraînement) | IA-PRD-01, XAI-*, ADM-07, UI-09, NFR-09 |
| 7b | régimes et anomalies (Isolation Forest, z-score) avec alertes sur le graphique ; score de risque et de performance attendue par actif | IA-PRD-03, IA-PRD-04 |
| 7c | sentiment des actualités (FinBERT ; français, D5), thèmes émergents, comparaison « avec / sans sentiment » | IA-SNT-01 à 03 |
| 7d | recommandations de portefeuille (Markowitz, parité de risque, rendements attendus par ML), application après confirmation | IA-PRD-02 |
| 7e | agent de trading : Gymnasium sur le modèle d'exécution unique, PPO et DQN, récompense ajustée au risque, régime et stratégie proposée, journal des décisions expliquées, comparaison aux références | IA-AGT-01 à 04 |
| 7f | « Données IA » : jeux, sources, licences, versions | ADM-04, OBJ-07 |

## D2 — Où tournent les modèles

- **Entraînement** : un job asynchrone d'ai-service (`POST` → 202 + `jobId`), pris par le worker d'ai-service (même image, autre commande, `libs/jobs`, `FOR UPDATE SKIP LOCKED`). Chaque entraînement est une exécution MLflow : paramètres, graine, source et version des données, métriques de chaque modèle et de la référence, artefacts (modèle, explications globales).
- **Registre** : MLflow (déjà dans la plateforme). Le modèle « actif » d'une tâche est une version du registre choisie par l'administrateur (ADM-07). Un modèle entraîné sur Yahoo porte l'étiquette de sa source et ne peut pas être activé « pour une mise en ligne » (ADR-020 D6).
- **Inférence** : ai-service charge la version active et calcule à la demande, avec un cache court ; le résultat affiché porte la date, la version du modèle, l'intervalle et l'avertissement « Simulation éducative — pas un conseil en investissement ».
- **Worker `ai-jobs`** (précisé le 03/11/2026, tranche 7a) : il donne signe de vie à chaque bloc de la validation walk-forward (vérification de santé de Docker, fichier de battement de cœur), et livre aussi la boîte d'envoi du journal d'audit d'ai-service à core-api (`libs/audit`, ADR-007 D12) : actions `AI_MODEL_TRAINED` et `AI_MODEL_ACTIVATED`, ajoutées à la liste fermée des actions externes de core-api et rangées dans le module « IA des marchés » des statistiques (ADM-11).
- **Première version active, les suivantes en attente** : la première version entraînée d'un instrument prédit aussitôt ; une nouvelle version attend que l'administrateur l'active (confirmation, action auditée) ; l'ancienne reste gardée et peut être réactivée.

## D3 — Données d'entraînement

- `TrainingDataSource` (ai-service, `domain/`) : un pipeline demande des séries, jamais une base. Première source : **market-engine**, par une route interne nouvelle (`GET /internal/v1/history/daily-closes/{symbol}`) qui renvoie les clôtures quotidiennes de l'historique réel (Yahoo Finance, autorisé en local, D6 d'ADR-020) ou, à défaut, synthétique, **avec la nature de la série** : un modèle entraîné sur du synthétique le dit à l'écran.
- Un panier d'instruments bien couverts (actions, indices, devises, matières premières) reçoit des modèles ; un instrument hors du panier dit qu'il n'a pas de modèle, au lieu d'une prédiction inventée.
- **Sources citées** (précisé le 03/11/2026) : chaque version garde la description complète des sources de ses journées d'entraînement (nom, adresse, licence, date de récupération), lue chez market-engine avec la série, et l'écran la cite (règle d'or 6).

## D4 — Prédiction de tendance (IA-PRD-01)

- **Cible** : le rendement logarithmique des 5 prochaines séances, et son signe (tendance). **Variables** : rendements passés (1, 5, 20 séances), volatilité réalisée, RSI, écart aux moyennes mobiles, volume relatif ; sentiment en 7c.
- **Modèles comparés** : référence naïve (dérive moyenne de la fenêtre, ou zéro), ARIMA (statsmodels), XGBoost, LSTM (PyTorch, petit). **Validation walk-forward** : fenêtre d'entraînement qui avance, chaque prédiction faite sur des données strictement antérieures ; jamais de mélange aléatoire. Un test dédié vérifie qu'aucune variable ne lit l'avenir.
- **Incertitude** : intervalle tiré des erreurs hors échantillon du walk-forward (quantiles empiriques des résidus, couverture mesurée et affichée).
- **Mesures** : erreur absolue moyenne, taux de bonne direction, couverture de l'intervalle — pour chaque modèle et pour la référence, dans MLflow et à l'écran. Un modèle qui ne bat pas la référence est montré comme tel.
- **Modèle affiché** (précisé le 03/11/2026, tranche 7a) : la prévision affichée vient du modèle **appris** (ARIMA, XGBoost ou LSTM) à la plus petite erreur moyenne, jamais de la référence. Raison : sur une marche presque aléatoire, la référence gagne souvent ; affichée seule, elle n'a aucune variable à expliquer, ce qui contredit XAI-INT (« SHAP calculé pour chaque prédiction affichée »). La référence reste la mesure à battre : sa prévision est affichée à côté, et la carte dit en toutes lettres si le modèle « fait mieux » ou « ne fait pas mieux » qu'elle (CLAUDE.md §10). Options écartées : afficher la référence quand elle gagne (pas d'explication possible), ou cacher la comparaison (malhonnête). Formules : F-AI-01 à F-AI-05.

## D5 — Sentiment en français (IA-SNT-01)

- **Anglais** : FinBERT (ProsusAI), poids sous **CC BY-NC-SA 4.0** (carte du modèle, vérifiée le 03/11/2026 ; le code du dépôt est sous Apache-2.0, les poids non) : usage non commercial, attribution, même licence pour une adaptation — le cadre déjà accepté pour Financial PhraseBank (ADR-020 D7). Chaque écran cite le modèle et cette restriction.
- **Français** : choix détaillé en 7c, dans le cadre d'ADR-020 D7 (traduction automatique étiquetée, jamais mélangée sans le dire, qualité mesurée sur un échantillon relu).

## D6 — Explications (XAI-*)

- **SHAP** pour chaque prédiction affichée (TreeExplainer pour XGBoost ; pour le LSTM et les modèles sans arbre, un explainer générique sur un fond réduit et fixé), **LIME** en complément sur la même prédiction ; ARIMA et la référence s'expliquent par leurs coefficients.
- Composant réutilisable **`ExplainCard`** : bascule « cette prédiction » (local : contributions signées, cascade) / « le modèle en général » (global : importance moyenne) ; graphique, tableau et phrase en français simple (« la baisse des 5 dernières séances tire la prévision vers le bas… »). Tests : forme et cohérence des valeurs SHAP (somme des contributions + valeur de base = sortie du modèle).

## D7 — Reproductibilité

- Graine fixée et inscrite dans MLflow ; mêmes données et même graine donnent les mêmes mesures (test).

## D8 — Régimes et anomalies (IA-PRD-03, tranche 7b, 05/11/2026)

- **Régimes par règles, pas par un modèle.** Tendance par rapport à la moyenne des 50 séances, volatilité par rapport à sa médiane de l'année (F-AI-06). Un modèle à états cachés estimé sur toute la série réécrirait le passé à chaque nouvelle séance : ce serait un biais d'anticipation à l'écran. La règle se refait à la main et ne change jamais un jour passé. L'agent de la tranche 7e pourra s'en servir.
- **Deux détecteurs, comparés sur les mêmes séances.** Z-score (référence simple, F-AI-07) et Isolation Forest (F-AI-08). La carte dit combien chacun en signale et combien sont communes (CLAUDE.md §10).
- **Calcul à la demande, sans modèle stocké.** La forêt est non supervisée : rien à valider avant usage, et tout instrument du catalogue a ses signaux, là où la prédiction n'existe que pour le panier. Le premier appel prend de 1 à 3 s, résultat gardé 10 minutes. La carte a son squelette, la page n'attend pas.
- **Anomalie ≠ gain ou perte** : les barres de son explication sont neutres, ni vertes ni rouges.

## D9 — Score des actifs (IA-PRD-04, tranche 7b, 05/11/2026)

- **Un modèle commun, pas un par instrument.** Le catalogue compte plus de 1 000 instruments : un modèle chacun coûterait cher et laisserait la plupart sans note. Deux XGBoost apprennent sur un panier de 23 actions, devises et matières premières, puis notent tout instrument assez ancien. Une note hors du panier le dit.
- **Note = rang dans le panier**, de 0 à 100 (F-AI-10). Elle se lit sans connaître les chiffres bruts, qui restent affichés à côté.
- **Notes neutres**, ni vertes ni rouges : un risque élevé n'est pas une perte.
- **Références naïves affichées, verdict compris.** Sur les vraies données, le modèle de rendement ne bat pas « zéro » : l'écran le dit au lieu de le cacher. C'est un résultat attendu sur des marchés presque efficients, et un enseignement du projet.
- **Purge de 30 jours communs**, plus que l'horizon de 20 séances : les places n'ont pas les mêmes jours fériés, et 20 séances d'un instrument peuvent couvrir plus de jours du calendrier commun.
- **« Mes analyses »** : signaux et notes se gardent figés, en JSON tel qu'affiché, dans `asset_analyses` ; ils se rouvrent sans recalcul, même après un changement de modèle.
- **Séance en cours** (réglé le 05/11/2026) : la dernière bougie pouvait être une journée inachevée, au volume trompeur. La série d'entraînement s'arrête désormais à la dernière journée finie en UTC. Règle simple et sans dépendance aux horaires : une place fermée à 15 h UTC attend minuit, un retard de quelques heures sans effet sur des modèles quotidiens.

## D10 — Sentiment des actualités (IA-SNT-01, IA-SNT-02, tranche 7c, 05/11/2026)

- **Un modèle par langue.** En anglais, FinBERT (ProsusAI, révision figée). En français, TF-IDF sur mots et paires de mots puis régression logistique, appris sur `financial-phrasebank-fr`, traduit automatiquement (ADR-020 D7). Avec 4 836 phrases traduites, un modèle simple s'entraîne en quelques secondes, se lit et se compare sans cacher les limites du jeu.
- **Les autres langues restent de côté** : aucun modèle n'a appris à les lire, le titre n'a donc pas de score. Mieux vaut un trou visible qu'un score sans fondement.
- **Seuls les titres sont lus et gardés** (CLAUDE.md §10) : titre, éditeur, date, lien et scores. Jamais le texte de l'article.
- **Le score** va de -1 à +1 : probabilité positive moins probabilité négative. Le score d'un actif un jour donné est la moyenne de ses titres de ce jour (F-AI-11).
- **Chaque modèle face à sa référence** : la classe majoritaire, sur chaque langue séparément (ADR-020 D7). Le français est mesuré en validation croisée à 5 plis. FinBERT est mesuré sur un échantillon de 500 phrases du jeu anglais, qui a servi à l'apprendre : sa mesure est **optimiste**, et l'écran le dit.
- **Reprise au dernier titre lu** : une analyse ne refait jamais ce qui l'est déjà. C'est un calcul long, demandé par l'administrateur, fait par le worker (ADR-002 D8).
- **Thèmes en hausse** (F-AI-12) : les mots des titres des 7 derniers jours comparés aux 28 d'avant, avec un minimum de 3 titres. Un calcul lisible, sans modèle de sujets : un élève peut le refaire à la main.
- **Évolution dans le temps** (IA-SNT-02, tranche 7c-3) : une courbe de tout le marché dans l'onglet Actualités, et la même sur la fiche d'un actif. Elle montre une moyenne glissante sur 7 jours, pondérée par le nombre de titres (F-AI-11) : sur la moyenne brute, un jour à un seul titre descendait à -0,9 et la courbe ne disait plus rien. La fiche d'un actif garde aussi la moyenne de chaque jour, lisible sur peu de points.
- **FinBERT n'est pas dans l'image** : 440 Mo téléchargés au premier usage dans le volume `ai-models` (`HF_HOME`), qui survit aux reconstructions. Seul `ai-jobs` le monte, car seul le worker analyse.
- **Usage non commercial, attribution affichée** : FinBERT et Financial PhraseBank sont cités sur la carte du sentiment et dans « Modèles d'IA » (licences en D5).
- **Relecture humaine requise :** ADR-020 D7 demande de publier la qualité de la traduction, avec le nom des relecteurs. `services/ai-service/app/data/relecture-traduction.csv` contient les 60 phrases tirées au hasard. Cette relecture reste à faire par une personne ; rien n'est inventé à sa place.

## D11 — Le sentiment comme variable (IA-SNT-03, tranche 7c-4, 05/11/2026)

- **Un candidat de plus, pas un remplacement.** « XGBoost avec sentiment » est le même XGBoost, avec deux variables en plus : le sentiment de l'actif et celui du marché (F-AI-13). Il concourt avec les autres sur les mêmes blocs walk-forward, et la règle reste celle de D4 : le modèle appris à la plus petite erreur est retenu. S'il gagne, la prévision affichée lit le sentiment, et SHAP le montre.
- **Pas de fuite d'information.** Une séance ne lit que les titres parus les 7 jours d'avant, jour même exclu : un titre paru après la clôture lirait l'avenir. Tests dédiés.
- **Un titre isolé n'est pas l'humeur du marché** : il en faut 5 sur la semaine. Sans ce seuil, la première mesure montrait un gain sur AAPL (3,14 % contre 3,24 %) ; il venait de quelques titres isolés de 2023 à 2025 et a disparu.
- **`colsample_bytree` passe à 1,0 sur XGBoost.** Avec un tirage de colonnes, les deux modèles différaient sans aucun titre, et l'écart affiché aurait été du hasard. Sans titre, ils prédisent désormais exactement pareil (test dédié).
- **La comparaison porte sur les seules séances testées qui avaient des titres.** Ailleurs, les deux modèles sont identiques : la moyenne de toutes les séances noierait l'écart.
- **Verdict seulement si l'apprentissage a vu assez de titres** : 30 séances testées et 60 apprises au dernier réentraînement. Sinon l'écran dit « trop tôt pour conclure », avec le nombre.
- **Résultat du 05/11/2026 sur les données réelles :** 46 séances testées, 39 apprises, écart nul ou presque (AAPL 2,08 % des deux côtés ; KO 2,16 % contre 2,17 %). Le sentiment n'apporte encore rien de mesurable : il couvre deux mois quand les modèles apprennent sur cinq ans.
- **Historique plus long : non disponible pour l'instant.** La tonalité historique de GDELT a été essayée le 05/11/2026 : l'API a répondu 429 à deux reprises, et n'a pas été forcée. La mesure s'améliore seule à mesure que les titres s'accumulent.
- **L'agent lira les mêmes variables** (tranche 7e), ce qui complétera IA-SNT-03.

## D12 — Recommandations de portefeuille (IA-PRD-02, tranche 7d, 05/11/2026)

- **La composition vient de core-api, jamais du navigateur.** Nouvelle route interne `GET /internal/v1/portfolios/{id}/holdings?ownerId=`, avec le jeton de service : un portefeuille d'un autre compte n'existe pas pour l'appelant. `InternalCallers` passe du module `audit` au noyau partagé, car deux modules s'en servent désormais.
- **Deux propositions, deux références.** La parité de risque ne lit que la covariance. Markowitz lit aussi le rendement attendu par le score des actifs (D9) : sans modèle actif, il n'est pas proposé. Chacune est comparée à la répartition actuelle et à des parts égales (CLAUDE.md §10).
- **Mêmes lignes, sans levier ni vente à découvert.** Le rééquilibrage répartit le capital investi ; les liquidités restent à part. Une ligne pèse au plus 40 % sous Markowitz, ou deux fois sa part égale quand il y a peu de lignes : sans plafond, une petite erreur sur un rendement attendu met tout sur une ligne.
- **Covariance rétrécie (Ledoit-Wolf)** sur un an de rendements quotidiens : avec plusieurs lignes, l'échantillon seul est instable.
- **Test sur le passé** (F-AI-16) : chaque mois, la décision ne lit que les séances d'avant. **Markowitz en est exclu** : le modèle de rendement a déjà vu ces séances, le résultat serait trop beau. L'écran le dit.
- **Aversion au risque de 4**, une valeur moyenne de la littérature, documentée plutôt que réglable : un réglage de plus n'apporterait rien à un élève.
- **Un calcul en job** (ADR-002 D8), figé tel que montré dans `portfolio_recommendations`.
- **Limite connue :** les rendements sont pris dans la devise de cotation de chaque ligne : le risque de change n'est pas compté. L'écran le dit.
- **Le modèle de rendement ne bat pas sa référence** (D9) : l'écran le répète à côté de chaque rendement attendu.
- **Application en deux temps.** `POST /api/v1/portfolios/{id}/rebalance-previews` montre les ordres sans rien envoyer ; `POST .../rebalances` les passe après confirmation. Les quantités sont calculées par core-api aux cours du moment (F-TRD-13), pas au moment de la proposition. Rien ne contourne le circuit normal : contrôle de risque, audit, idempotence par ordre.
- **Pas de transaction d'ensemble** : un rééquilibrage est une suite d'ordres de marché, et l'un peut être refusé ou attendre l'ouverture de sa place. Chaque ordre a son résultat, montré à l'écran.
- **Une proposition périmée est refusée** : si les lignes ont changé, core-api répond `REBALANCE_OUTDATED` et demande une nouvelle proposition.

## D13 — Agent de trading (IA-AGT-01 à 04, tranche 7e, 06/11/2026)

- **Environnement Gymnasium, une position à la fois.** Trois actions : conserver, acheter, vendre. L'agent décide à la clôture d'une séance et gagne le mouvement jusqu'à la suivante : il ne voit jamais le prix qu'il va toucher. Tout investi ou tout en liquidités, sans vente à découvert : c'est lisible, et cela se compare directement à l'achat conservé.
- **Coûts du modèle d'exécution unique.** Chaque changement de position paie `simulate_execution` (`libs/execution-model`) sur un ordre de référence de 100 000 : spread, impact et frais de la classe d'actif, avec la volatilité et le volume de la séance (CLAUDE.md §9).
- **État :** les variables de la prédiction de tendance (`ALL_FEATURE_NAMES`, avec le sentiment de D11) et la position courante.
- **PPO et DQN, de Stable-Baselines3.** Réseau de 32 et 32 neurones, 40 000 pas, sur processeur : une trentaine de secondes par entraînement, en job (ADR-002 D8).
- **Récompense (F-AI-17) : rendement total moins baisse maximale.** La première version pénalisait chaque jour de baisse : le calcul à la main montre que ne jamais investir devenait la meilleure réponse, et PPO l'a appris (0 opération). **La correction vient de ce calcul, pas de l'année de test :** λ n'a pas été réglé pour améliorer le résultat affiché. Un point de baisse maximale coûte un point de rendement.
- **Découpage : les 252 dernières séances pour le test, le reste, quatre ans au plus, pour apprendre.** La mise à l'échelle n'apprend que sur le passé (test dédié). **Pas de walk-forward à plusieurs plis, écart assumé à §10 :** réentraîner l'agent à chaque pli multiplierait la minute d'attente. La prédiction garde son walk-forward ; ici, un seul pli hors échantillon, strictement postérieur, et un test vérifie qu'une séance future ne change aucune décision passée.
- **Références :** achat conservé et croisement de moyennes (20, 50), sur les mêmes séances et avec les mêmes coûts (F-AI-18). L'agent fait souvent moins bien, surtout sur une année de forte hausse : l'écran le dit tel quel.
- **Régime et stratégie proposée :** la règle de D8 lit le régime de chaque séance ; la stratégie vient d'une table par régime (`STRATEGY_OF_REGIME`), pas du réseau. L'écran montre aussi ce que l'agent a réellement fait dans chaque régime.
- **Explication :** d'abord par occultation, **remplacée par SHAP et LIME en D15** : le critère de XAI-INT les demande. Les entraînements déjà gardés restent tels quels, avec leur méthode d'origine.
- **Confiance de DQN :** ses valeurs Q n'ont pas d'échelle de probabilité. Un softmax brut donnait environ 34 % partout ; divisées par 0,01 (un point de rendement quotidien), elles se lisent. Le glossaire dit que ce n'est pas une probabilité de gagner.
- **Figé tel que montré.** `agent_runs.content` garde le résultat complet ; les avis vont dans `agent_decision_reviews`, à part : juger une décision ne change rien à ce que l'agent a fait.
- **Un droit :** `ai:use`. Un entraînement appartient à son auteur : celui d'un autre compte répond 404.
- **Limite connue :** une seule graine et une seule année de test. Un résultat isolé ne prouve pas qu'une méthode vaut mieux qu'une autre, et l'écran n'en tire aucune conclusion générale.

## D14 — Données IA (ADM-04, tranche 7f, 06/11/2026)

Le cahier dit qu'un administrateur « gère » les données utilisées par les modèles. Comme pour ADM-02 (ADR-035), gérer n'est pas inventer.

| Option | Pour | Contre |
|---|---|---|
| **Voir chaque jeu, et écarter seulement ce qui peut l'être (retenue)** | répond à « gérer » ; aucune donnée sans source | la liste des jeux change dans le code, pas à l'écran |
| Consultation seule | très simple | l'administrateur ne gère rien |
| Téléverser ou modifier un jeu depuis l'écran | souple | une donnée sans source ni licence entrerait dans un modèle, contraire à CLAUDE.md §10 et à la règle d'or 19 |

- **Quatre jeux, mesurés à l'ouverture :** l'historique quotidien, le sentiment des actualités, Financial PhraseBank en français et les poids de FinBERT. Chacun dit sa nature, son contenu, sa source, sa licence, sa version et les modèles qu'il nourrit.
- **Un nouveau jeu arrive par `libs/datasets`**, avec sa source, sa licence et ses contrôles de qualité, comme un nouvel instrument arrive par le catalogue.
- **Seul le sentiment peut être écarté.** Sans historique, ou sans les modèles de sentiment, plus rien ne tourne : le serveur répond 409 (`DATASET_REQUIRED`). Écarté, le sentiment vaut zéro partout, comme une séance sans titre. Les modèles déjà appris ne changent pas.
- **La décision demande une raison, reste affichée et va au journal d'audit.** L'agent et MLflow gardent la trace : `usesSentiment` pour chaque entraînement de l'agent, étiquette `sentiment` pour chaque version de la tendance.
- **Version :** une empreinte SHA-256 pour un fichier, une révision figée pour FinBERT, la date de dernière mise à jour pour l'historique et les titres. Une empreinte de tout l'historique demanderait de relire 4,6 millions de séances à chaque ouverture, pour une valeur qui change chaque jour.
- **Les chiffres de l'historique** viennent de `history_ranges`, déjà tenue à jour à l'écriture, par `GET /internal/v1/history/coverage` : aucune bougie n'est relue. Si market-engine ne répond pas, le jeu passe à « Indisponible » et le reste de l'écran se lit.
- **Limite connue :** la couverture range un instrument sous sa source principale, sans détailler les journées d'une source secondaire.

## D15 — Une explication pour chaque modèle (XAI-00, XAI-INT, XAI-VIS, tranche 7g, 06/11/2026)

Le rituel de fin de phase a montré des manques : XAI-00 vise tous les modèles, et le critère de XAI-INT demande SHAP, avec LIME en complément.

| Modèle | Local | Contrôle | Global | Écran |
|---|---|---|---|---|
| Tendance (XGBoost, LSTM, ARIMA) | SHAP | LIME | moyenne des \|SHAP\| | fiche actif |
| Score des actifs (risque et performance) | SHAP exact | LIME | moyenne des \|SHAP\| | fiche actif |
| Anomalies (Isolation Forest) | SHAP exact | LIME, chaque séance signalée | moyenne des \|SHAP\| | fiche actif |
| Agent de trading (PPO, DQN) | SHAP (KernelExplainer) sur la confiance | LIME, changements de position | moyenne des \|SHAP\| | Agent IA |
| Sentiment d'un titre (FinBERT, français) | SHAP sur les mots | LIME sur le texte | mots qui pèsent le plus | fiche actif |
| Recommandations | décomposition d'Euler, exacte | sans objet | part de risque par ligne | portefeuille |

- **Recommandations : pas de SHAP, et c'est voulu.** Une répartition vient d'un calcul, pas d'un modèle appris. La décomposition d'Euler (F-AI-20) explique tout l'écart de risque, et répond à XAI-INT-03. La seule partie apprise, le rendement attendu, s'explique dans le score de chaque actif.
- **Agent : SHAP sur la confiance, pas sur l'action.** Une action est un choix discret ; la confiance dans cette action est continue, donc additive. Coût mesuré : 2 secondes de plus par entraînement.
- **Sentiment : à la demande.** FinBERT relit le titre jusqu'à 256 fois, soit une demi-minute sur processeur. Expliquer les 3 000 titres d'avance prendrait plusieurs heures pour des titres jamais ouverts. Le calcul passe par un job et son résultat reste (`article_explanations`). Un titre pas encore expliqué répond 200 avec `explanation: null` : c'est un état normal, pas une erreur.
- **`ExplainCard` partout**, avec sa bascule locale et globale (XAI-VIS-05). Pour un titre, le « général » est calculé sur les titres déjà expliqués : il s'enrichit à l'usage, et l'écran ne prétend pas décrire tout le modèle.
- **Limite connue :** LIME pour le score des actifs demande un échantillon gardé avec le modèle. Les versions déjà entraînées restent expliquées par SHAP seul ; les suivantes ont les deux.
- **Modèles IA (ADM-07) :** l'agent n'a ni version active ni activation : ses entraînements appartiennent à leurs auteurs et restent figés. L'administrateur voit les 20 derniers. Régimes, anomalies et recommandations n'ont pas de version : ils se recalculent à chaque lecture, et l'écran le dit.
- **Mes analyses (UI-09)** montre aussi les recommandations de chaque portefeuille.

## Conséquences

- Dépendances d'ai-service : numpy, pandas, scikit-learn, statsmodels, xgboost, torch (processeur seulement), shap, lime, mlflow ; puis transformers (7c), gymnasium et stable-baselines3 (7e). Toutes s'installent sous Python 3.14 (essai du 03/11/2026). Sur macOS, XGBoost demande OpenMP : `brew install libomp` (README, prérequis).
- Nouvelle route interne de market-engine (clôtures quotidiennes) ; ai-service obtient un worker et une table `jobs` dans le schéma `ai`.

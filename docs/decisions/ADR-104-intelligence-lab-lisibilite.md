# ADR-104 — Intelligence Lab lisible : métriques du backtest (EXT-237) et hiérarchie visuelle des quatre pages (EXT-236)

- **Statut :** accepté le 23/11/2026, décisions prises en autonomie (demande [`docs/demandes/2026-11-23-intelligence-lab-lisibilite.md`](../demandes/2026-11-23-intelligence-lab-lisibilite.md)).
- **Exigences :** EXT-237 (métriques du backtest), EXT-236 (Stratégies, Agent IA, Mes analyses, Structuration).
- **Prolonge :** ADR-103 (Intelligence Lab en espaces de travail), ADR-096 (design system), ADR-049 D1 (un seul style d'onglets), ADR-021 (backtests), ADR-032 (vérification locale).

## D1 — EXT-237 : les mesures sont calculées par le moteur, une fois, et gardées avec le backtest

- **Contexte.** Le rapport EXT-232 à 235 listait comme « demandé mais sans donnée » : taux de réussite, facteur de profit, P&L mensuel, courbe de drawdown, répartition gagnants / perdants. Tout se déduit du journal des ordres et de la courbe de valeur que le moteur produit déjà.
- **Options.** (a) Calcul dans le navigateur : refusé (ADR-103 D3 : une formule côté interface échappe à `docs/formules.md` et aux tests du moteur). (b) Calcul à chaque lecture, à partir du journal stocké : tous les backtests, anciens compris, auraient leurs mesures, mais la réponse changerait de sens selon la version du code qui la relit. (c) **Calcul au moment du backtest, dans le domaine du moteur (`app/domain/backtest/performance.py`), stocké avec la stratégie (clé `performance` du JSON `backtests.strategies`)**.
- **Choix : (c).** Comme la version du modèle d'exécution, les mesures sont celles du moteur qui a fait le calcul. Un backtest enregistré avant EXT-237 n'a pas la clé : la réponse porte `performance: null`, que l'interface dit « non calculé pour ce backtest ». Aucune migration : la colonne est déjà du JSON ; aucun champ existant ne change (test de contrat `test_backtest_strategies_announce_their_performance_or_null_for_older_ones`).
- **Périmètre.** Seul le backtest d'un instrument (`BacktestService.compute`). Le trading de paires (deux jambes), les études de robustesse et les stratégies en direct ne changent pas.

## D2 — Erreur trouvée et corrigée : la fourchette et l'impact comptés deux fois dans F-STR-09

`round_trips` (rapport expliqué, EXT-34) ajoutait au coût d'un achat et retirait d'une vente le courtage **et** la fourchette et l'impact. Or le montant d'une exécution est au prix exécuté, qui les contient déjà (`simulate_execution` : prix = cours ± demi-fourchette ± impact) ; les liquidités du backtest ne retirent que le courtage. Les phrases « Meilleure et pire opération » sous-estimaient donc chaque résultat d'environ deux fois la fourchette et l'impact de l'opération.

- Test qui reproduit l'erreur : `test_closed_results_add_up_to_the_change_in_value_of_a_real_run` (une vraie simulation qui finit en liquidités : la somme des résultats doit égaler valeur finale − capital) ; il échoue sans la correction.
- Correction : seul le courtage s'ajoute au montant. L'exemple de `test_explanation.py` change en conséquence (+96 → +98, −54 → −52, prix moyens 100,20 → 100,10 et 105,20 → 105,10) ; la fiche F-STR-09 dit la correction.
- Effet visible : les phrases « Meilleure et pire opération » de tous les backtests (elles sont recalculées à la lecture) donnent des résultats un peu meilleurs, désormais cohérents avec la courbe de valeur. Aucune autre mesure ne bouge.
- Cette correction est nécessaire à EXT-237 : sans elle, « meilleure position » et la phrase du rapport sur la même page auraient divergé, ou les nouvelles mesures auraient hérité de l'erreur.

## D3 — Conventions des mesures (fiches F-STR-10, F-STR-13, F-STR-14)

- **Position** : d'un achat à la vente qui ramène la quantité à zéro ; une vente fractionnée par le volume du jour reste **une** position. Résultat net de tous les coûts (F-STR-09 corrigée).
- **Position ouverte en fin de période** : non comptée (résultat non réalisé, déjà dans la courbe) ; `hasOpenPosition` le dit. L'achat-conservation n'a donc jamais de position refermée : ses mesures de positions valent null, ce qui est vrai.
- **Résultat nul** : ni gagnant ni perdant, compté dans les positions refermées.
- **Facteur de profit** sans position perdante : non défini (null), jamais un grand nombre.
- **Rendement par mois** : celui de F-STR-10 (déjà utilisé par le rapport expliqué), publié avec la dernière séance du mois ; premier et dernier mois éventuellement partiels.
- **Série de drawdown** : une valeur par point de `equity`, même ordre, plus haut compté depuis le capital de départ, comme le drawdown maximal publié (F-RSK-06) : `max(drawdown) = metrics.maxDrawdown` (testé à l'unité et en intégration). Le drawdown maximal existait déjà : aucun champ en double.

## D4 — Ce qui n'est pas ajouté

- **Ratio de Calmar, facteur de récupération** : aucune définition fixée dans le projet (rendement annualisé ou total, période de mesure du drawdown) ; en ajouter une serait une décision de méthode, pas une déduction.
- **Tableau par scénario de marché** : le moteur ne découpe pas un backtest en scénarios ; les régimes de l'agent IA sont un autre calcul (ai-service).
- **P&L mensuel en devise** : seul le rendement mensuel (fraction) est publié ; le montant se déduirait de la valeur, mais n'a pas été demandé comme mesure distincte.

## D5 — Poids de la réponse

La série de drawdown est un tableau de nombres aligné sur `equity` (pas d'objets répétant la date), arrondi au millionième : environ 9 octets par séance, soit ~11 Ko pour 1 250 séances et une stratégie. Les montants des positions sont rendus au centime, comme la courbe.

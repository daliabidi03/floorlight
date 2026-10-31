-- Glossaire (EXT-08), Phase 5 : stratégies et backtesting (ANA-03 à ANA-05 ; ADR-021 ;
-- docs/formules.md F-STR-01 à F-STR-03).
INSERT INTO glossary_terms (code, category, term, definition, example)
VALUES
('backtest', 'SIMULATION', $$Backtest$$,
 $$Rejouer une stratégie sur l'historique d'un actif : chaque jour, elle décide avec les seuls cours connus ce jour-là, et ses ordres passent avec les mêmes frais qu'un vrai ordre. Le résultat dit ce qu'elle aurait donné, pas ce qu'elle donnera.$$,
 $$Stratégie testée de 2021 à 2025 sur Coca-Cola : 10 000 USD deviennent 12 300 USD, soit +23 %.$$),
('look-ahead-bias', 'SIMULATION', $$Biais d'anticipation$$,
 $$Erreur d'un backtest qui décide un jour donné avec un cours qu'on ne connaissait pas encore ce jour-là. Le résultat paraît bien meilleur qu'il ne l'aurait été. Floorlight décide à la clôture et exécute le lendemain à l'ouverture.$$,
 $$Acheter le 3 mars parce que le cours du 4 mars monte de 5 % : impossible en vrai, +5 % gagnés à tort.$$),
('equity-curve', 'SIMULATION', $$Courbe de valeur$$,
 $$Valeur du portefeuille d'une stratégie à la clôture de chaque séance : ses liquidités, plus ses titres au cours du jour.$$,
 $$10 000 USD au départ, 10 970 USD après une hausse de 10 %, 9 881 USD après une baisse de 10 %.$$),
('buy-and-hold', 'TRADING', $$Achat-conservation$$,
 $$Acheter une fois au début et garder jusqu'à la fin, sans rien faire d'autre. C'est la référence : une stratégie active ne vaut la peine que si elle fait mieux, frais compris.$$,
 $$100 actions achetées à 50 USD, gardées 5 ans, revendues 65 USD : +30 % avant dividendes.$$),
('moving-average-crossover', 'TECHNICAL_ANALYSIS', $$Croisement de moyennes mobiles$$,
 $$Comparer une moyenne courte et une moyenne longue des cours : la courte au-dessus de la longue signale une tendance haussière, en dessous une tendance baissière.$$,
 $$Moyenne sur 20 séances à 105, sur 50 séances à 101 : tendance haussière, la stratégie est investie.$$),
('momentum', 'TECHNICAL_ANALYSIS', $$Momentum$$,
 $$Variation du cours sur une période : cours du jour divisé par celui d'il y a n séances, moins 1. Une stratégie de momentum reste investie tant que cette variation est positive.$$,
 $$Cours de 120 aujourd'hui, de 100 il y a 60 séances : momentum de +20 %.$$),
('mean-reversion-strategy', 'TECHNICAL_ANALYSIS', $$Retour à la moyenne$$,
 $$Pari qu'un cours parti loin de sa moyenne y reviendra : acheter quand il tombe sous la bande basse de Bollinger, revendre quand il repasse au-dessus de sa moyenne.$$,
 $$Moyenne à 100, bande basse à 94 : achat à 93, revente quand le cours repasse 100.$$),
('annualized-return', 'RISK', $$Rendement annualisé$$,
 $$Rendement ramené à une année, intérêts composés : (1 + rendement de la période) puissance (252 / nombre de séances), moins 1. Il permet de comparer des périodes de longueurs différentes.$$,
 $$+21 % en 126 séances, soit une demi-année : 1,21 × 1,21 - 1 = +46,41 % par an.$$);

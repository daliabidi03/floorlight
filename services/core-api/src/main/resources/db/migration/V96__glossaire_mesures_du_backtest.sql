-- EXT-236 et EXT-237 : les mesures que le moteur de backtest tire désormais de son journal des
-- ordres et de sa courbe (fiches F-STR-10, F-STR-13), expliquées là où elles s'affichent. La courbe
-- de drawdown (F-STR-14) s'explique par le terme existant « drawdown maximal » : un second terme
-- « drawdown » rendait la question « explain the drawdown » ambiguë pour Dali.

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES
('win-rate', 'SIMULATION', $$Taux de réussite$$,
 $$La part des positions refermées qui ont rapporté de l'argent, une fois tous les coûts payés. Une position encore ouverte à la fin n'est pas comptée.$$,
 $$11 positions refermées, dont 5 gagnantes : taux de réussite de 45,5 %. Une stratégie peut gagner moins souvent qu'elle ne perd et finir positive, si ses gains sont plus grands.$$,
 $$Positions gagnantes ÷ positions refermées. Une position va d'un achat à la vente qui ramène la quantité à zéro.$$,
 $$Le journal des ordres du backtest (prix exécutés, courtage).$$,
 $$market-engine, moteur de backtest (domain/backtest/performance.py).$$,
 $$F-STR-13 ; appariement au coût moyen F-STR-09.$$),
('profit-factor', 'SIMULATION', $$Facteur de profit$$,
 $$La somme des gains des positions gagnantes divisée par la somme des pertes des perdantes. Au-dessus de 1, les gains l'emportent.$$,
 $$Gains de 3 018 USD, pertes de 1 846 USD : facteur de profit de 1,63. Sans aucune position perdante, il n'est pas défini.$$,
 $$Somme des résultats positifs ÷ valeur absolue de la somme des résultats négatifs, nets de tous les coûts.$$,
 $$Les positions refermées du backtest.$$,
 $$market-engine, moteur de backtest (domain/backtest/performance.py).$$,
 $$F-STR-13.$$),
('monthly-return', 'SIMULATION', $$Rendement mensuel$$,
 $$La variation de la valeur de la stratégie sur un mois, de la fin du mois précédent à la fin de celui-ci. Il montre si le résultat vient de quelques mois ou de tous.$$,
 $$Fin février 10 096 USD, fin mars 10 042 USD : rendement de mars de −0,5 %.$$,
 $$Valeur à la dernière séance du mois ÷ valeur à la dernière séance du mois précédent − 1 ; le premier mois part du capital de départ.$$,
 $$La courbe de valeur, une valeur par séance.$$,
 $$market-engine, moteur de backtest (domain/backtest/explanation.py).$$,
 $$F-STR-10 ; premier et dernier mois éventuellement partiels.$$);

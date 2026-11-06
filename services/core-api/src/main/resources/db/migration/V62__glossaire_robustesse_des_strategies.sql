-- Glossaire de la robustesse des stratégies (EXT-14, EXT-15, ADR-040).
INSERT INTO glossary_terms (code, category, term, definition, example) VALUES
('overfitting', 'RISK', $$Surapprentissage$$,
 $$Une stratégie trop réglée sur le passé : elle a appris le hasard de cette période, pas une règle durable. Elle brille sur les séances vues et déçoit sur les autres.$$,
 $$Un Sharpe de 2,1 sur les séances vues et de 0,3 sur les séances gardées est un signal d'alerte.$$),
('deflated-sharpe', 'RISK', $$Sharpe dégonflé$$,
 $$La probabilité que le Sharpe observé dépasse vraiment zéro, une fois compté le nombre de réglages essayés : plus on essaie, plus le meilleur résultat peut venir du hasard.$$,
 $$Un meilleur Sharpe trouvé parmi 24 réglages et dégonflé à 60 % n'est pas une preuve.$$),
('block-bootstrap', 'RISK', $$Bootstrap par blocs$$,
 $$Fabriquer un autre historique possible en tirant au hasard des blocs de séances réelles : les séances voisines restent ensemble, et les périodes agitées le restent aussi.$$,
 $$Avec des blocs de 20 séances, 240 séances se refont à partir de 12 tirages.$$);

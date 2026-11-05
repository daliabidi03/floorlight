-- Glossaire des signaux de marché (IA-PRD-03, EXT-08, ADR-028 D8).
INSERT INTO glossary_terms (code, category, term, definition, example) VALUES
('market-regime', 'ARTIFICIAL_INTELLIGENCE', $$Régime de marché$$,
 $$L'humeur d'un actif, résumée en deux questions : le cours est-il au-dessus de sa moyenne des 50 séances, et sa volatilité dépasse-t-elle nettement sa normale de l'année ?$$,
 $$Cours sous sa moyenne et volatilité 1,6 fois sa normale : « baisse agitée ».$$),
('isolation-forest', 'ARTIFICIAL_INTELLIGENCE', $$Isolation Forest$$,
 $$Modèle qui cherche ce qui sort du lot : il coupe les séances au hasard selon leurs mesures, et une séance étrange se retrouve seule après très peu de coupes. Il regarde plusieurs mesures à la fois, là où le z-score n'en regarde qu'une.$$,
 $$Une baisse de 2 % avec un volume 4 fois plus fort que d'habitude peut être repérée par la forêt, pas par le z-score.$$),
('isolation-depth', 'ARTIFICIAL_INTELLIGENCE', $$Profondeur d'isolement$$,
 $$Le nombre moyen de coupes qu'il faut à l'Isolation Forest pour isoler une séance. Moins il en faut, plus la séance est inhabituelle.$$,
 $$Une séance ordinaire demande 11 coupes, un krach 6.$$);

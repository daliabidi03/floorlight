-- Glossaire (EXT-08), Phase 4 tranche C6b : score de diversification (RSK-03 ; F-RSK-12).

INSERT INTO glossary_terms (code, category, term, definition, example)
VALUES
('diversification-score', 'RISK', $$Score de diversification$$,
 $$Note sur 100 de la façon dont le risque est réparti : 50 points pour le nombre de positions de même taille équivalent (jusqu'à 10), 25 pour le nombre de classes d'actifs détenues, 25 pour des positions peu corrélées entre elles. Faible sous 40, bon à partir de 70.$$,
 $$Trois positions (50 %, 30 %, 20 %) en actions et obligations, corrélation moyenne 0,13 : 13 + 8 + 22 = 43 sur 100, diversification moyenne.$$);

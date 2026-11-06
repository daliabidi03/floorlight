-- Glossaire de l'agent de trading (IA-AGT-01 à 04, EXT-08, ADR-028 D15).
INSERT INTO glossary_terms (code, category, term, definition, example) VALUES
('reinforcement-learning', 'ARTIFICIAL_INTELLIGENCE', $$Apprentissage par renforcement$$,
 $$Un programme apprend par essais et erreurs : il agit, reçoit une récompense, et retient ce qui a bien marché. Ici, la récompense est le gain du jour, moins une pénalité quand le portefeuille s'enfonce sous son plus haut.$$,
 $$Après 20 000 décisions rejouées, l'agent sait qu'acheter juste avant une baisse lui coûte plus que rester en liquidités.$$),
('agent-confidence', 'ARTIFICIAL_INTELLIGENCE', $$Confiance de l'agent$$,
 $$La part que l'agent donne à l'action qu'il choisit, entre ses trois actions : acheter, vendre, conserver. Ce n'est pas la probabilité d'avoir raison : c'est sa préférence ce jour-là.$$,
 $$60 % sur « Acheter » : l'agent préfère acheter, sans écarter les deux autres actions.$$);

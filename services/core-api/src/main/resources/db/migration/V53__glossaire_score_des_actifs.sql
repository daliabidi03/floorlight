-- Glossaire du score des actifs (IA-PRD-04, EXT-08, ADR-028 D9).
INSERT INTO glossary_terms (code, category, term, definition, example) VALUES
('asset-risk-score', 'ARTIFICIAL_INTELLIGENCE', $$Note de risque$$,
 $$Note de 0 à 100 qui situe la volatilité attendue d'un actif sur 20 séances par rapport à celle du panier d'instruments appris. Plus elle est haute, plus l'actif devrait bouger fort, dans un sens ou dans l'autre.$$,
 $$Une note de 80 : la volatilité attendue dépasse celle de 80 % des prédictions du panier.$$),
('expected-performance', 'ARTIFICIAL_INTELLIGENCE', $$Note de performance attendue$$,
 $$Note de 0 à 100 qui situe le rendement attendu d'un actif sur 20 séances par rapport à celui du panier appris. Ce n'est ni une promesse ni un conseil : prédire un rendement est très difficile, et le modèle est comparé à une référence pour le montrer.$$,
 $$Une note de 60 : le rendement attendu dépasse celui de 60 % des prédictions du panier.$$);

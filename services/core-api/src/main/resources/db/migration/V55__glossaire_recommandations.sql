-- Glossaire des recommandations de portefeuille (IA-PRD-02, EXT-08, ADR-028 D12).
INSERT INTO glossary_terms (code, category, term, definition, example) VALUES
('risk-parity', 'ARTIFICIAL_INTELLIGENCE', $$Parité de risque$$,
 $$Une répartition où chaque ligne apporte la même part du risque total. Une ligne agitée pèse moins de capital, une ligne calme pèse plus. Elle n'a pas besoin de prédire les cours.$$,
 $$Deux lignes sans lien, à 10 % et 20 % de volatilité : 2/3 du capital sur la première, 1/3 sur la seconde.$$),
('mean-variance', 'ARTIFICIAL_INTELLIGENCE', $$Optimisation de Markowitz$$,
 $$Choisir les parts qui donnent le meilleur rendement attendu, moins un coût pour le risque pris. Le résultat dépend beaucoup des rendements attendus : une erreur sur eux se retrouve dans les parts.$$,
 $$Avec un rendement attendu de 5 % et 10 % et des volatilités de 10 % et 20 %, sans lien : 55 % et 45 %.$$),
('risk-share', 'ARTIFICIAL_INTELLIGENCE', $$Part du risque$$,
 $$Ce qu'une ligne apporte au risque du portefeuille. Elle diffère de sa part du capital : une ligne agitée ou liée aux autres pèse plus dans le risque que dans le capital. Les parts du risque font 100 %.$$,
 $$Deux lignes à parts égales, à 10 % et 20 % de volatilité : 20 % et 80 % du risque.$$);

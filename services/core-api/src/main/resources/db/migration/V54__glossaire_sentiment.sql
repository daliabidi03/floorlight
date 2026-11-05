-- Glossaire du sentiment des actualités (IA-SNT-01, IA-SNT-02, EXT-08, ADR-028 D10).
INSERT INTO glossary_terms (code, category, term, definition, example) VALUES
('news-sentiment', 'ARTIFICIAL_INTELLIGENCE', $$Sentiment des actualités$$,
 $$Le ton d'un titre, lu par un modèle : positif, neutre ou négatif. Le score va de -1 à +1 : c'est la probabilité que le titre soit positif moins celle qu'il soit négatif. Seul le titre est lu, jamais l'article.$$,
 $$Un titre positif à 80 % et négatif à 5 % a un score de +0,75.$$),
('rising-theme', 'ARTIFICIAL_INTELLIGENCE', $$Thème en hausse$$,
 $$Un mot qui revient plus souvent dans les titres de la semaine que dans ceux des quatre semaines d'avant, et dans au moins trois titres. Le multiplicateur compare ces deux fréquences.$$,
 $$×6 : le mot pèse six fois plus dans les titres de la semaine qu'avant.$$);

-- IA des marchés (Phase 7, EXT-08 ; ADR-028) : les mots de la prédiction de tendance, de son
-- explication (XAI) et de l'écran « Modèles IA », dans une rubrique à part.
ALTER TABLE glossary_terms DROP CONSTRAINT glossary_terms_category_check;
ALTER TABLE glossary_terms
    ADD CONSTRAINT glossary_terms_category_check
        CHECK (category IN ('MARKETS', 'TRADING', 'RISK', 'TECHNICAL_ANALYSIS', 'FUNDAMENTAL_ANALYSIS',
                            'BONDS', 'MACROECONOMICS', 'COMMODITIES', 'DERIVATIVES', 'SIMULATION', 'DATA',
                            'ARTIFICIAL_INTELLIGENCE'));

INSERT INTO glossary_terms (code, category, term, definition, example)
VALUES
('trend-prediction', 'ARTIFICIAL_INTELLIGENCE', $$Prédiction de tendance$$,
 $$Estimation, par un modèle, de la variation d'un prix sur les prochaines séances, avec une fourchette d'incertitude. Elle se trompe souvent : c'est un exercice, pas une promesse.$$,
 $$Prévision de +0,8 % sur 5 séances pour KO, fourchette de −2,1 % à +3,5 % : environ 8 fois sur 10, la vraie variation y tombe.$$),
('naive-baseline', 'ARTIFICIAL_INTELLIGENCE', $$Référence naïve$$,
 $$La prévision la plus simple possible, ici la tendance moyenne passée. Un modèle plus compliqué n'est utile que s'il se trompe moins qu'elle.$$,
 $$Si KO a pris en moyenne 0,1 % par séance, la référence prévoit +0,5 % sur 5 séances, quoi qu'il arrive.$$),
('walk-forward', 'ARTIFICIAL_INTELLIGENCE', $$Validation walk-forward$$,
 $$Tester un modèle comme dans la vraie vie : il apprend sur le passé, prédit la période suivante, puis on avance et on recommence. Il ne voit jamais l'avenir qu'il prédit.$$,
 $$Apprendre sur 2021, prédire le 1er trimestre 2022 ; apprendre jusqu'à mars 2022, prédire le 2e trimestre ; et ainsi de suite.$$),
('prediction-interval', 'ARTIFICIAL_INTELLIGENCE', $$Intervalle de prédiction$$,
 $$Fourchette dans laquelle la vraie valeur devrait tomber avec une probabilité donnée. Ici, elle est tirée des erreurs passées du modèle, sur des séances qu'il n'avait pas vues.$$,
 $$Intervalle à 80 % de −2 % à +3 % : sur 100 prévisions, environ 80 réalisations tombent dedans.$$),
('interval-coverage', 'ARTIFICIAL_INTELLIGENCE', $$Couverture de l'intervalle$$,
 $$Part des fois où la vraie valeur est réellement tombée dans l'intervalle annoncé. Proche du niveau annoncé, l'intervalle est honnête.$$,
 $$Intervalle annoncé à 80 %, couverture mesurée de 76 % : l'incertitude est un peu sous-estimée.$$),
('mean-absolute-error', 'ARTIFICIAL_INTELLIGENCE', $$Erreur absolue moyenne$$,
 $$Moyenne des écarts entre la prévision et la réalité, sans tenir compte de leur signe. Plus elle est petite, plus le modèle est précis.$$,
 $$Erreurs de +1 %, −3 % et +2 % : erreur absolue moyenne de 2 %.$$),
('direction-accuracy', 'ARTIFICIAL_INTELLIGENCE', $$Taux de bonne direction$$,
 $$Part des prévisions qui annoncent le bon sens, hausse ou baisse. Une pièce de monnaie fait 50 % : il faut faire nettement mieux.$$,
 $$Le bon sens annoncé 540 fois sur 1 000 : taux de bonne direction de 54 %.$$),
('shap-value', 'ARTIFICIAL_INTELLIGENCE', $$Contribution SHAP$$,
 $$Part d'une prévision due à chaque variable, calculée par la méthode SHAP : la valeur de base plus toutes les contributions redonne exactement la prévision.$$,
 $$Base +0,2 %, rendement des 5 séances −0,5 %, RSI +0,1 % : prévision de −0,2 %.$$),
('lime', 'ARTIFICIAL_INTELLIGENCE', $$LIME$$,
 $$Méthode d'explication qui imite le modèle autour d'une seule prévision par une formule simple ; ses poids disent quelles variables comptent à cet endroit. Elle sert à vérifier SHAP.$$,
 $$Si LIME et SHAP désignent tous deux le RSI sur 14 séances comme la variable principale, l'explication est solide.$$),
('feature-importance', 'ARTIFICIAL_INTELLIGENCE', $$Importance des variables$$,
 $$Poids de chaque variable dans les prévisions du modèle en général, et non dans une seule : la moyenne des contributions SHAP, prises sans leur signe.$$,
 $$Volatilité sur 20 séances : 0,4 point en moyenne ; volume relatif : 0,05 point. Le modèle regarde surtout la volatilité.$$),
('log-return', 'RISK', $$Rendement logarithmique$$,
 $$Logarithme du rapport entre deux prix. Pour de petites variations, il est presque égal au rendement simple, et il s'additionne d'une séance à l'autre.$$,
 $$De 100 à 101 USD : rendement simple de 1 %, rendement logarithmique de 0,995 %.$$);

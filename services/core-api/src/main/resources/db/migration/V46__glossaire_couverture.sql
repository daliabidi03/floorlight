-- Laboratoire de la couverture (FOR-04, EXT-08 ; ADR-024 D3) : les mots de son écran, reliés à la
-- leçon qui les explique (CTX-03).
INSERT INTO glossary_terms (code, category, term, definition, example, lesson_slug)
VALUES
('hedge-ratio', 'DERIVATIVES', $$Ratio de couverture$$,
 $$Montant de l'instrument de couverture à vendre pour chaque unité de la position couverte ; celui de variance minimale vaut covariance des rendements divisée par variance de la couverture.$$,
 $$Si A bouge en moyenne de 1,4 % quand B bouge de 1 %, le ratio vaut 1,4 : pour 10 000 USD de A, vendre 14 000 USD de B.$$,
 'couverture-et-paires'),
('out-of-sample', 'SIMULATION', $$Vérification hors échantillon$$,
 $$Juger une méthode sur des données qu'elle n'a pas vues pendant son réglage : sur ses propres données, elle paraît toujours meilleure qu'elle ne l'est.$$,
 $$Ratio de couverture estimé sur les 126 premières séances de l'année, couverture vérifiée sur les 126 suivantes.$$,
 'backtester-sans-se-tromper');

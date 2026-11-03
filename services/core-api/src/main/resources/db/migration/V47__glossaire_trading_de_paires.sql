-- Trading de paires (FOR-04, EXT-08 ; ADR-024 D4) : les mots de son écran, reliés à la leçon qui
-- les explique (CTX-03).
INSERT INTO glossary_terms (code, category, term, definition, example, lesson_slug)
VALUES
('z-score', 'RISK', $$Écart réduit (z)$$,
 $$Distance d'une valeur à sa moyenne, comptée en écarts-types : au-delà de 2 dans un sens ou dans l'autre, la valeur est rare.$$,
 $$Écart de 0,30 pour une moyenne de 0,10 et un écart-type de 0,08 : z = (0,30 − 0,10) / 0,08 = 2,5.$$,
 'couverture-et-paires'),
('formation-period', 'SIMULATION', $$Période de formation$$,
 $$Séances qui servent seulement à estimer le modèle d'une stratégie, avant qu'elle ne passe le moindre ordre : la suite est jugée sur des cours que le modèle n'a jamais vus.$$,
 $$120 séances de formation pour estimer bêta, la moyenne et l'écart-type de l'écart, puis 1 an de trading.$$,
 'couverture-et-paires');

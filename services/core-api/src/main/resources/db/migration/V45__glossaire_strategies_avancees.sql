-- Laboratoire des stratégies avancées (FOR-04, EXT-08 ; ADR-024) : les mots de son écran qui
-- n'étaient pas encore au glossaire central, chacun relié à la leçon qui l'explique (CTX-03).
INSERT INTO glossary_terms (code, category, term, definition, example, lesson_slug)
VALUES
('option-greeks', 'DERIVATIVES', $$Grecques d'une option$$,
 $$Sensibilités du prix d'une option : au cours de l'actif (delta), à la variation du delta (gamma), à la volatilité (vega), au temps qui passe (theta) et au taux (rho).$$,
 $$Call de delta 0,52 : si l'action gagne 1, le call gagne environ 0,52 ; de theta −0,012, il perd environ 0,012 par jour.$$,
 'les-options'),
('breakeven-price', 'DERIVATIVES', $$Seuil de rentabilité$$,
 $$Cours de l'actif à l'échéance pour lequel une stratégie ne gagne ni ne perd, primes comprises.$$,
 $$Call 100 payé 4 : seuil à 104 ; au-dessous, perte ; au-dessus, gain.$$,
 'strategies-d-options'),
('delta-hedging', 'DERIVATIVES', $$Couverture en delta$$,
 $$Acheter ou vendre l'actif pour que la position ne gagne ni ne perde sur un petit mouvement de son cours ; à refaire quand le delta change.$$,
 $$100 calls de delta 0,52 : vendre 52 actions rend la position neutre à un petit mouvement de l'action.$$,
 'couverture-et-paires');

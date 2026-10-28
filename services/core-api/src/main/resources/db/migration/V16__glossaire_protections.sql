-- Glossaire (EXT-08), Phase 4 tranche C4 : protections d'une position (RSK-03).

INSERT INTO glossary_terms (code, category, term, definition, example)
VALUES
('stop-loss', 'TRADING', $$Stop-loss$$,
 $$Seuil de perte : si le cours descend jusqu'à lui, toute la position est vendue au marché, automatiquement. Il limite la perte, sans garantir le prix exact.$$,
 $$Action achetée 100 USD, stop-loss à 95 USD : à 95 USD, elle est vendue ; perte limitée vers −5 %, plus les frais.$$),
('take-profit', 'TRADING', $$Take-profit$$,
 $$Objectif de gain : si le cours monte jusqu'à lui, toute la position est vendue au marché, automatiquement, pour encaisser le gain.$$,
 $$Action achetée 100 USD, take-profit à 120 USD : à 120 USD, elle est vendue ; gain d'environ +20 %, moins les frais.$$),
('trailing-stop', 'TRADING', $$Stop suiveur$$,
 $$Stop-loss qui monte avec le cours : il reste à une distance fixe, en pourcentage, sous le plus haut atteint, et ne redescend jamais.$$,
 $$Stop suiveur à 5 % : achat à 100 USD, seuil 95 ; le cours monte à 110, le seuil passe à 104,50 ; à 104,50 la position est vendue.$$);

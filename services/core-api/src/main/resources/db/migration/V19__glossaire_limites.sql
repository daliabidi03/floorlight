-- Glossaire (EXT-08), Phase 4 tranche C6a : limites de risque et feu de risque (RSK-01, RSK-03).

INSERT INTO glossary_terms (code, category, term, definition, example)
VALUES
('risk-limit', 'RISK', $$Limite de risque$$,
 $$Part maximale de la valeur du portefeuille qu'un instrument, une classe d'actifs, une devise ou la VaR peut atteindre. Une limite bloquante empêche l'ordre qui la franchirait ; une limite d'alerte prévient seulement.$$,
 $$Limite de 40 % par instrument : avec 10 000 USD, un achat qui porterait Coca-Cola à 5 000 USD (50 %) est bloqué.$$),
('risk-light', 'RISK', $$Feu de risque$$,
 $$Avant chaque ordre, un score de 0 à 100 : la part de la limite la plus sollicitée après l'ordre. Vert sous 60, orange de 60 à 99, rouge à 100 ou si l'ordre est bloqué. Trois raisons disent pourquoi.$$,
 $$Coca-Cola passerait de 30 % à 35 % du portefeuille pour une limite de 40 % : 35 / 40 = 0,875, score 88, feu orange.$$),
('pre-trade-check', 'RISK', $$Contrôle avant l'ordre$$,
 $$Vérification faite avant de passer l'ordre, puis refaite par le serveur au moment où il est passé : l'aperçu de l'écran ne suffit jamais à l'autoriser.$$,
 $$Feu vert quand Coca-Cola pesait 30 % ; entre-temps, un ordre limité l'a portée à 38 % : l'achat qui la porterait à 45 % est refusé au passage (limite 40 %).$$);

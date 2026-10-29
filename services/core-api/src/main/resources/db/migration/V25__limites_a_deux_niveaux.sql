-- Limites à deux niveaux (décision de l'utilisateur du 29/10/2026, ADR-012 D21) : pour un même type
-- et une même cible, un seuil d'avertissement (WARN, non bloquant) et un seuil de blocage (BLOCK).
-- Par défaut, la concentration prévient au-delà de 40 % et bloque au-delà de 60 % (DefaultRiskLimits).

DROP INDEX risk_limits_rule_idx;

-- Un seul seuil de chaque nature par type et par cible ; l'ordre des seuils est vérifié par le domaine
CREATE UNIQUE INDEX risk_limits_rule_idx ON risk_limits (portfolio_id, kind, coalesce(target, ''), severity);

UPDATE glossary_terms
SET definition = $$Part maximale de la valeur du portefeuille qu'un instrument, une classe d'actifs, une devise ou la VaR peut atteindre. Au-delà du seuil d'avertissement, le feu passe à l'orange et l'ordre reste possible ; au-delà du seuil de blocage, l'ordre qui alourdirait la part est refusé.$$,
    example    = $$Avertissement à 40 %, blocage à 60 % par instrument : avec 10 000 USD, porter Coca-Cola à 4 500 USD (45 %) passe avec un avertissement ; à 6 500 USD (65 %), l'achat est bloqué.$$
WHERE code = 'risk-limit';

UPDATE glossary_terms
SET definition = $$Avant chaque ordre, un score de 0 à 100 pour la limite la plus sollicitée : 60 au seuil d'avertissement, 100 au seuil de blocage. Vert sous 60, orange de 60 à 99, rouge à 100 ou si l'ordre est bloqué. Trois raisons disent pourquoi.$$,
    example    = $$Coca-Cola passerait de 30 % à 45 % du portefeuille (avertissement à 40 %, blocage à 60 %) : score 70, feu orange, l'ordre passe.$$
WHERE code = 'risk-light';

UPDATE glossary_terms
SET example = $$Feu vert quand Coca-Cola pesait 30 % ; entre-temps, un ordre limité l'a portée à 58 % : l'achat qui la porterait à 65 % est refusé au passage (blocage à 60 %).$$
WHERE code = 'pre-trade-check';

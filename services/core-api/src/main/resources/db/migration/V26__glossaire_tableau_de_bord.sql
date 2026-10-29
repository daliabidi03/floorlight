-- Tableau de bord vitrine (UI-02, ADR-013 D6 et D7) : la variation du jour du portefeuille, les
-- marchés de gré à gré de la planète des marchés (EXT-11), et le feu de risque du portefeuille tel
-- qu'il est, en plus de celui d'un ordre envisagé.

INSERT INTO glossary_terms (code, category, term, definition, example)
VALUES
('portfolio-day-change', 'TRADING', $$Variation du jour$$,
 $$Écart entre la valeur du portefeuille au dernier cours et sa valeur à la clôture de la veille, en montant et en pourcentage. Un achat ne la fait pas bouger (les liquidités baissent d'autant) ; ses frais, si.$$,
 $$10 170 USD à la clôture d'hier, 10 290 USD maintenant : +120 USD, soit +1,18 %.$$),
('over-the-counter', 'MARKETS', $$Marché de gré à gré$$,
 $$Marché sans bourse ni lieu unique : banques et courtiers traitent directement entre eux. Les devises et les emprunts d'État s'y échangent ; ils n'ont donc pas de ville sur la carte des places.$$,
 $$La paire EUR/USD s'échange 24 h sur 24, 5 jours sur 7, sans bourse centrale.$$);

UPDATE glossary_terms
SET definition = $$Un score de 0 à 100 pour la limite la plus sollicitée, avant chaque ordre et pour le portefeuille tel qu'il est : 60 au seuil d'avertissement, 100 au seuil de blocage. Vert sous 60, orange de 60 à 99, rouge à 100 ou si l'ordre est bloqué. Trois raisons disent pourquoi.$$
WHERE code = 'risk-light';

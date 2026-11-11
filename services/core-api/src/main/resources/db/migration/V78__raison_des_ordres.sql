-- Lot F (EXT-76) : la raison d'un ordre, en une phrase, écrite par son auteur (facultative).
-- Les ordres du portefeuille d'exemple (EXT-28, ADR-045) reçoivent la leur : ce sont ceux que la
-- plateforme a passés au moment de « task seed », reconnus par leur instrument, leur sens et leur
-- type, et passés dans les cinq minutes qui suivent le premier ordre du portefeuille (un ordre de
-- l'utilisateur, plus tard, n'est jamais touché).

ALTER TABLE orders
    ADD COLUMN note TEXT CHECK (char_length(note) BETWEEN 1 AND 280);

WITH example_reasons (symbol, side, order_type, note) AS (
    VALUES ('AAPL', 'BUY', 'MARKET', $$Ouvrir une position en actions américaines : Apple, très échangée, à la fourchette étroite.$$),
           ('MC', 'BUY', 'MARKET', $$Diversifier en Europe : LVMH, cotée à Paris en euros, une autre devise que le portefeuille.$$),
           ('EURUSD', 'BUY', 'MARKET', $$S'exposer à l'euro face au dollar : une position de change, sans frais de courtage.$$),
           ('GC', 'BUY', 'MARKET', $$Un peu d'or : il réagit souvent autrement que les actions.$$),
           ('UST-2031', 'BUY', 'MARKET', $$Une obligation du Trésor américain : un revenu fixe et un risque plus faible.$$),
           ('KO', 'BUY', 'MARKET', $$Aller-retour sur Coca-Cola : acheter puis revendre aussitôt, pour voir ce que coûtent la fourchette et les frais.$$),
           ('KO', 'SELL', 'MARKET', $$Fermer l'aller-retour : le résultat montre le coût de la fourchette, du glissement et des frais.$$),
           ('XOM', 'BUY', 'MARKET', $$Acheter ExxonMobil, pour en revendre la moitié ensuite.$$),
           ('XOM', 'SELL', 'MARKET', $$Vendre la moitié : le résultat réalisé porte sur ces titres, le reste de la position reste ouvert.$$),
           ('JPM', 'BUY', 'LIMIT', $$Acheter JPMorgan seulement si le cours baisse de 10 % : un ordre à cours limité qui attend.$$),
           ('AAPL', 'SELL', 'STOP', $$Protéger la position Apple : vendre si le cours perd 15 %.$$))
UPDATE orders AS o
SET note = reasons.note
FROM example_reasons AS reasons,
     portfolios AS p
WHERE p.id = o.portfolio_id
  AND p.kind = 'EXAMPLE'
  AND o.note IS NULL
  AND o.source = 'MANUAL'
  AND o.symbol = reasons.symbol
  AND o.side = reasons.side
  AND o.order_type = reasons.order_type
  AND o.created_at <= (SELECT min(first.created_at) FROM orders AS first WHERE first.portfolio_id = o.portfolio_id)
                      + INTERVAL '5 minutes';

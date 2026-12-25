-- « Que veut dire ETF ? » restait sans réponse : le mot est à l'écran (Marchés), pas au glossaire.
INSERT INTO glossary_terms (code, category, term, definition, example) VALUES
('etf', 'MARKETS', $$ETF$$,
 $$Un fonds coté en bourse qui suit un panier d'actifs, souvent un indice. Il s'achète et se vend comme une action, et une seule part répartit l'argent sur tout le panier.$$,
 $$Une part d'un ETF sur un indice de 500 sociétés, à 100 USD, suit les 500 à la fois.$$);

-- Chaque fiche répond à comment, sur quoi, d'où et selon quelle norme (AUD-09).
UPDATE glossary_terms SET
    method = $$Le prix d'une part suit la valeur du panier ; il change au fil des échanges en bourse.$$,
    data_used = $$Le cours de la part et la composition du panier suivi.$$,
    source = $$Définition rédigée pour Floorlight.$$,
    standard = $$Directive 2009/65/CE sur les fonds collectifs (OPCVM) et orientations de l'ESMA sur les fonds cotés (ESMA/2014/937).$$,
    updated_at = now()
WHERE code = 'etf';

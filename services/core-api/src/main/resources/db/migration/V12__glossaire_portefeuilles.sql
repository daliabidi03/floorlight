-- Glossaire (EXT-08), Phase 4 tranche C1 : nouvelle rubrique « Trading » et termes des
-- portefeuilles (TRD-04, UI-03 ; ADR-012 D2, D7).

ALTER TABLE glossary_terms DROP CONSTRAINT glossary_terms_category_check;
ALTER TABLE glossary_terms
    ADD CONSTRAINT glossary_terms_category_check
        CHECK (category IN ('MARKETS', 'TRADING', 'TECHNICAL_ANALYSIS', 'FUNDAMENTAL_ANALYSIS', 'BONDS',
                            'MACROECONOMICS', 'COMMODITIES', 'SIMULATION', 'DATA'));

INSERT INTO glossary_terms (code, category, term, definition, example)
VALUES
('portfolio', 'TRADING', $$Portefeuille$$,
 $$Argent virtuel et titres détenus pour une même stratégie : des liquidités dans une devise de référence et des positions sur des instruments. On peut en ouvrir plusieurs.$$,
 $$« Croissance » : 100 000 USD au départ, dont 60 000 USD placés en actions et 40 000 USD gardés en liquidités.$$),
('initial-capital', 'TRADING', $$Capital initial$$,
 $$Somme virtuelle déposée à l'ouverture du portefeuille, dans sa devise de référence : le point de départ pour mesurer le gain ou la perte.$$,
 $$Capital initial 100 000 USD, valeur totale 104 500 USD : gain de 4 500 USD, soit +4,5 %.$$),
('available-cash', 'TRADING', $$Liquidités$$,
 $$Argent du portefeuille qui n'est pas placé : il paie les achats et les frais et reçoit le produit des ventes. Jamais négatif : ni découvert, ni effet de levier.$$,
 $$100 000 USD de liquidités ; achat de 10 actions à 250 USD avec 2 USD de frais : il reste 97 498 USD.$$),
('invested-value', 'TRADING', $$Valeur investie$$,
 $$Ce que valent les positions au dernier cours, converti dans la devise de référence du portefeuille.$$,
 $$10 actions Airbus à 180 EUR, avec 1 EUR = 1,08 USD : 10 × 180 × 1,08 = 1 944 USD investis.$$),
('total-value', 'TRADING', $$Valeur totale$$,
 $$Liquidités + valeur investie : ce que vaudrait le portefeuille si tout était vendu au dernier cours, sans frais.$$,
 $$40 000 USD de liquidités + 61 500 USD investis = 101 500 USD.$$),
('profit-since-start', 'TRADING', $$Gain depuis le début$$,
 $$Valeur totale moins capital initial : gains des ventes et des positions encore ouvertes, frais déduits. Il repart de zéro après une réinitialisation.$$,
 $$Valeur totale 101 500 USD, capital initial 100 000 USD : +1 500 USD, soit +1,5 %.$$),
('portfolio-reset', 'TRADING', $$Réinitialisation$$,
 $$Remet le portefeuille à son capital initial : ordres en attente annulés, positions retirées sans être vendues. Le journal garde tout l'historique.$$,
 $$Un portefeuille tombé à 82 000 USD repart à 100 000 USD ; la ligne « Réinitialisation, +18 000 USD » reste au journal.$$),
('transaction-journal', 'TRADING', $$Journal des mouvements$$,
 $$Chaque entrée et sortie de liquidités (capital, achats, ventes, frais, réinitialisation), dans l'ordre. Une ligne écrite ne peut plus être modifiée ni effacée.$$,
 $$Ligne 2 : achat de 10 AAPL, −2 502,00 USD ; liquidités après le mouvement : 97 498,00 USD.$$),
('exchange-rate', 'TRADING', $$Taux de change$$,
 $$Prix d'une devise dans une autre. Un achat dans une autre devise que celle du portefeuille est converti au taux du moment, noté au journal avec sa source.$$,
 $$EUR/USD = 1,0800 : 1 000 EUR valent 1 080 USD ; un achat de 1 000 EUR coûte 1 080 USD à un portefeuille en dollars.$$),
('cross-rate', 'TRADING', $$Taux croisé$$,
 $$Taux entre deux devises calculé en passant par le dollar, quand aucune paire du catalogue ne les relie directement.$$,
 $$GBP/USD = 1,27 et USD/TND = 3,10 : 1 GBP = 1,27 × 3,10 = 3,937 TND.$$);

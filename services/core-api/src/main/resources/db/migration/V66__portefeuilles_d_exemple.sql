-- Portefeuille d'exemple (EXT-28, ADR-045) : créé par `task seed` pour chaque compte qui peut
-- trader, rempli par l'API comme le ferait l'utilisateur, étiqueté « Exemple » à l'écran. Il se
-- trade comme un portefeuille personnel, hors de la limite des portefeuilles personnels.
ALTER TABLE portfolios DROP CONSTRAINT portfolios_kind_check;
ALTER TABLE portfolios
    ADD CONSTRAINT portfolios_kind_check CHECK (kind IN ('PERSONAL', 'COMPETITION', 'EXAMPLE'));

ALTER TABLE portfolios DROP CONSTRAINT portfolios_trading_window_check;
ALTER TABLE portfolios ADD CONSTRAINT portfolios_trading_window_check CHECK (
    (kind IN ('PERSONAL', 'EXAMPLE') AND trading_opens_at IS NULL AND trading_closes_at IS NULL)
    OR (kind = 'COMPETITION' AND trading_opens_at < trading_closes_at));

-- Un seul par compte : relancer `task seed` ne le recrée pas
CREATE UNIQUE INDEX portfolios_one_example_per_owner ON portfolios (owner_id) WHERE kind = 'EXAMPLE';

-- Le terme de son étiquette (EXT-08)
INSERT INTO glossary_terms (code, category, term, definition, example)
VALUES
('example-data', 'DATA', $$Exemple$$,
 $$Donnée d'exemple : créée par la plateforme pour que l'écran ne soit pas vide dès la première visite. Les ordres ont été passés en argent virtuel, aux cours du fil, par le même modèle d'exécution que les vôtres ; vous pouvez la modifier ou la réinitialiser.$$,
 $$Le « Portefeuille d'exemple » de chaque compte : 100 000 USD virtuels, des positions ouvertes et fermées, des ordres en attente et leur historique.$$);

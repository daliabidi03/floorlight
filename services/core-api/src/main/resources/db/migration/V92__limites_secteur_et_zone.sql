-- Les règles de diversification par secteur et par zone géographique (EXT-144, ADR-090).
--
-- Deux types de limite de plus. market-engine mesure la part du secteur et de la zone de
-- l'instrument avant et après l'ordre ; core-api les compare aux seuils, comme les autres parts.
-- La règle de la plateforme (DefaultRiskLimits) prévient au-delà de 40 % pour un secteur et de 70 %
-- pour une zone ; une politique adoptée (module de structuration) peut les durcir.
ALTER TABLE risk_limits DROP CONSTRAINT risk_limits_kind_check;
ALTER TABLE risk_limits
    ADD CONSTRAINT risk_limits_kind_check CHECK (kind IN ('MAX_POSITION_WEIGHT', 'MAX_ASSET_CLASS_WEIGHT',
                                                          'MAX_CURRENCY_WEIGHT', 'MAX_DAILY_VAR',
                                                          'MAX_SECTOR_WEIGHT', 'MAX_ZONE_WEIGHT'));

ALTER TABLE risk_alerts DROP CONSTRAINT risk_alerts_kind_check;
ALTER TABLE risk_alerts
    ADD CONSTRAINT risk_alerts_kind_check CHECK (kind IN ('MAX_POSITION_WEIGHT', 'MAX_ASSET_CLASS_WEIGHT',
                                                          'MAX_CURRENCY_WEIGHT', 'MAX_DAILY_VAR',
                                                          'MAX_SECTOR_WEIGHT', 'MAX_ZONE_WEIGHT'));

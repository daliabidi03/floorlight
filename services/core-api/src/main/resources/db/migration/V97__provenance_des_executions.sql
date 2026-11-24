-- Provenance des exécutions et ordres suspendus au changement de mode (EXT-240, ADR-107, AUD-01, AUD-04).
-- Ajouter une colonne ne touche aucune ligne : l'ajout seul des exécutions et du journal reste entier.
-- Rien n'est reconstitué après coup : une colonne vide veut dire « non enregistré ».

-- L'instant du prix donné au modèle d'exécution, sur sa place (ADR-107 D1) ; vide avant EXT-240
ALTER TABLE executions
    ADD COLUMN price_quoted_at TIMESTAMPTZ;

-- Le mode du prix au passage d'un ordre et à la pose d'une protection (ADR-107 D2) : ils ne
-- s'exécutent qu'avec un prix de ce mode. Vide avant EXT-240 : l'application attend alors un prix réel
ALTER TABLE orders
    ADD COLUMN price_mode TEXT CHECK (price_mode IN ('SIMULATED', 'HISTORICAL_REPLAY', 'REAL_DELAYED'));

ALTER TABLE protections
    ADD COLUMN price_mode TEXT CHECK (price_mode IN ('SIMULATED', 'HISTORICAL_REPLAY', 'REAL_DELAYED'));

-- Un portefeuille d'exemple retiré (ADR-107 D4) : gardé en base pour l'audit, invisible pour son
-- titulaire, remplacé par un nouvel exemple. Jamais supprimé
ALTER TABLE portfolios
    ADD COLUMN retired_at         TIMESTAMPTZ,
    ADD COLUMN retirement_reason  TEXT CHECK (char_length(retirement_reason) BETWEEN 1 AND 300),
    ADD CONSTRAINT portfolios_retirement_check
        CHECK ((retired_at IS NULL) = (retirement_reason IS NULL)
            AND (retired_at IS NULL OR kind = 'EXAMPLE'));

-- Un ordre suspendu par un changement de mode est dit à son propriétaire (ADR-107 D2)
ALTER TABLE notifications
    DROP CONSTRAINT notifications_type_check,
    ADD CONSTRAINT notifications_type_check
        CHECK (type IN ('ORDER_EXECUTED', 'ORDER_REJECTED', 'ORDER_SUSPENDED', 'STOP_TRIGGERED', 'PRICE_ALERT',
                        'JOB_FINISHED', 'GAME_LEVEL', 'COMPETITION_RESULT', 'SECURITY', 'ANNOUNCEMENT'));

ALTER TABLE notification_preferences
    DROP CONSTRAINT notification_preferences_type_check,
    ADD CONSTRAINT notification_preferences_type_check
        CHECK (type IN ('ORDER_EXECUTED', 'ORDER_REJECTED', 'ORDER_SUSPENDED', 'STOP_TRIGGERED', 'PRICE_ALERT',
                        'JOB_FINISHED', 'GAME_LEVEL', 'COMPETITION_RESULT', 'SECURITY', 'ANNOUNCEMENT'));

-- Un portefeuille retiré ne garde ni son nom ni sa place d'exemple : le nouvel exemple du compte les reprend
DROP INDEX portfolios_owner_name_idx;
CREATE UNIQUE INDEX portfolios_owner_name_idx ON portfolios (owner_id, lower(name)) WHERE retired_at IS NULL;

DROP INDEX portfolios_one_example_per_owner;
CREATE UNIQUE INDEX portfolios_one_example_per_owner ON portfolios (owner_id)
    WHERE kind = 'EXAMPLE' AND retired_at IS NULL;

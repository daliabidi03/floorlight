-- L'export détaillé de l'historique (EXT-147, ADR-091) : deux faits du moment de l'ordre que la
-- base ne gardait pas. Vides pour ce qui précède : l'export écrit « non enregistré », jamais un
-- feu ou une source reconstitués après coup.

-- Le feu de risque des limites revérifiées au passage de l'ordre (RSK-01) ; vide pour une
-- protection, qui n'est pas jugée
ALTER TABLE orders
    ADD COLUMN risk_light TEXT CHECK (risk_light IN ('GREEN', 'ORANGE', 'RED'));

-- La nature du dernier prix donné au modèle d'exécution (règle d'or 19). Ajouter une colonne ne
-- touche aucune ligne : l'ajout seul des exécutions reste entier
ALTER TABLE executions
    ADD COLUMN price_source TEXT
        CHECK (price_source IN ('SIMULATED', 'HISTORICAL_REPLAY', 'REAL_DELAYED', 'COMPUTED_FROM_CURVE'));

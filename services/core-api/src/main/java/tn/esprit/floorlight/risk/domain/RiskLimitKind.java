package tn.esprit.floorlight.risk.domain;

/** Ce qu'une limite de risque encadre (RSK-01, RSK-03), en part de la valeur du portefeuille. */
public enum RiskLimitKind {
    /** Part d'un instrument : la concentration. */
    MAX_POSITION_WEIGHT,
    /** Part d'une classe d'actifs (actions, obligations, matières premières, devises). */
    MAX_ASSET_CLASS_WEIGHT,
    /** Part exposée à une devise autre que celle du portefeuille. */
    MAX_CURRENCY_WEIGHT,
    /** VaR historique 95 % à 1 jour (F-RSK-02), en part de la valeur. */
    MAX_DAILY_VAR,
    /**
     * Part d'un secteur (11 secteurs GICS), mesurée par market-engine avant et après l'ordre
     * (EXT-144, ADR-090).
     */
    MAX_SECTOR_WEIGHT,
    /** Part d'une zone géographique, mesurée comme le secteur (EXT-144, ADR-090). */
    MAX_ZONE_WEIGHT
}

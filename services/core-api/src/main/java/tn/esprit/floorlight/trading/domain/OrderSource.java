package tn.esprit.floorlight.trading.domain;

/**
 * Qui a créé l'ordre : l'utilisateur, une protection de sa position (RSK-03) ou une stratégie en
 * direct (EXT-16).
 */
public enum OrderSource {
    MANUAL,
    STOP_LOSS,
    TAKE_PROFIT,
    TRAILING_STOP,
    STRATEGY;

    /** Une protection réduit le risque : elle passe toujours. Tout le reste est jugé. */
    public boolean isCheckedAgainstRiskLimits() {
        return this == MANUAL || this == STRATEGY;
    }
}

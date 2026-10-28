package tn.esprit.floorlight.trading.domain;

import java.math.BigDecimal;

/** Une exécution calculée par le modèle unique (TRD-02), dans la devise de cotation. */
public record SimulatedFill(
        BigDecimal quantity,
        BigDecimal price,
        BigDecimal notional,
        BigDecimal commission,
        BigDecimal spreadCost,
        BigDecimal impactCost) {}

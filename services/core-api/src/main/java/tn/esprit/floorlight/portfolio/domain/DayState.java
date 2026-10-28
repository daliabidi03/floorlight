package tn.esprit.floorlight.portfolio.domain;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;

/** Liquidités et quantités détenues à la fin d'une journée (UTC), dans la devise du portefeuille. */
public record DayState(LocalDate day, BigDecimal cash, Map<String, BigDecimal> quantities) {

    public DayState {
        quantities = Map.copyOf(quantities);
    }
}

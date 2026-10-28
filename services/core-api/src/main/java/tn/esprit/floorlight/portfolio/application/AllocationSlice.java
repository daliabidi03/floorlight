package tn.esprit.floorlight.portfolio.application;

import java.math.BigDecimal;

/**
 * Une part du portefeuille (UI-03) : une classe d'actifs (ou les liquidités, {@code CASH}), ou une
 * devise.
 *
 * @param value valeur du moment, en devise du portefeuille
 * @param share part de la valeur totale (0,25 = 25 %)
 */
public record AllocationSlice(String key, BigDecimal value, BigDecimal share) {}

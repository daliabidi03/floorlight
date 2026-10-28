package tn.esprit.floorlight.risk;

import java.math.BigDecimal;
import java.util.Optional;

/**
 * Un ordre envisagé, à évaluer face aux limites de risque du portefeuille (RSK-01).
 *
 * @param price prix de l'ordre (cours limite, seuil d'un stop) ; vide pour un ordre au marché : le
 *     dernier cours est pris
 */
public record PlannedTrade(String symbol, boolean isBuy, BigDecimal quantity, Optional<BigDecimal> price) {}

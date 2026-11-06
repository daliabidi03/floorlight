package tn.esprit.floorlight.portfolio.application;

import java.math.BigDecimal;
import java.time.Instant;
import tn.esprit.floorlight.portfolio.domain.ReferenceCurrency;

/** Ce qui a changé depuis la visite précédente ; `previousVisitAt` est nul à la première visite. */
public record SinceLastVisit(
        Instant previousVisitAt, BigDecimal valueChange, ReferenceCurrency referenceCurrency, long tradeCount) {}

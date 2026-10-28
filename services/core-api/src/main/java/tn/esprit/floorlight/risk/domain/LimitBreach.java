package tn.esprit.floorlight.risk.domain;

import java.math.BigDecimal;
import java.util.Optional;

/**
 * Une limite dépassée.
 *
 * @param subject instrument, classe d'actifs ou devise ; vide pour la VaR du portefeuille
 * @param observed part mesurée (de la valeur du portefeuille), au-delà du seuil de la règle
 */
public record LimitBreach(LimitRule rule, Optional<String> subject, BigDecimal observed) {}

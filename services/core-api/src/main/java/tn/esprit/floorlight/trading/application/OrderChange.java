package tn.esprit.floorlight.trading.application;

import java.math.BigDecimal;

/**
 * Modification d'un ordre actif (TRD-01) : nouvelle quantité totale, nouveaux cours.
 *
 * @param expectedVersion version lue : refus si l'ordre a changé depuis (exécution partielle)
 */
public record OrderChange(BigDecimal quantity, BigDecimal limitPrice, BigDecimal stopPrice, long expectedVersion) {}

package tn.esprit.floorlight.portfolio.domain;

import java.math.BigDecimal;
import java.util.Optional;

/**
 * Effet d'une exécution sur une position.
 *
 * @param realizedPnl gain ou perte réalisé par la partie qui ferme la position (0 si elle grandit)
 * @param remainder ce qui reste de l'exécution quand elle retourne la position (une vente plus
 *     grande que la position acheteuse) : il ouvre une nouvelle position, de sens contraire
 */
public record PositionChange(BigDecimal realizedPnl, Optional<Trade> remainder) {}

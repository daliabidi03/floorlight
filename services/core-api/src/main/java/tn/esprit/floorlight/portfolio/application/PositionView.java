package tn.esprit.floorlight.portfolio.application;

import java.math.BigDecimal;
import java.util.Optional;
import tn.esprit.floorlight.portfolio.domain.Position;

/**
 * Une position ouverte et sa valeur du moment (UI-04).
 *
 * @param marketValue quantité × dernier cours × taux, en devise du portefeuille ; vide sans cours ou sans taux
 * @param unrealizedPnl valeur du moment − base de coût (P&L latent, frais d'achat compris)
 */
public record PositionView(Position position, Optional<BigDecimal> marketValue, Optional<BigDecimal> unrealizedPnl) {}

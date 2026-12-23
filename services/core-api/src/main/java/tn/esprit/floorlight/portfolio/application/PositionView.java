package tn.esprit.floorlight.portfolio.application;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.util.Optional;
import tn.esprit.floorlight.market.LatestPrice;
import tn.esprit.floorlight.portfolio.domain.Position;

/**
 * Une position et sa valeur du moment (UI-04). Pour une position fermée, rien n'est valorisé.
 *
 * @param lastPrice dernier cours reçu, dans la devise de cotation
 * @param marketValue quantité × dernier cours × taux, en devise du portefeuille ; vide sans cours ou sans taux
 * @param unrealizedPnl valeur du moment − base de coût (P&L latent, frais d'achat compris)
 */
public record PositionView(
        Position position,
        Optional<LatestPrice> lastPrice,
        Optional<BigDecimal> marketValue,
        Optional<BigDecimal> unrealizedPnl) {

    /** Décimales d'un ratio (0,123456 = +12,35 % à l'affichage). */
    static final int RATIO_SCALE = 6;

    /** P&L latent en part de la base de coût (docs/formules.md, F-TRD-11). */
    public Optional<BigDecimal> unrealizedPnlRatio() {
        BigDecimal basis = position.costBasis().abs();
        if (basis.signum() == 0) {
            return Optional.empty();
        }
        return unrealizedPnl.map(pnl -> pnl.divide(basis, RATIO_SCALE, RoundingMode.HALF_EVEN));
    }

    /**
     * Ce que la position a gagné ou perdu depuis la clôture précédente, au taux du moment : valeur ×
     * (cours − clôture) / cours. Vide sans cours, sans taux ou sans clôture précédente.
     */
    Optional<BigDecimal> dayChange() {
        return lastPrice
                .filter(price -> price.previousClose() != null && price.price().signum() != 0)
                .flatMap(price ->
                        marketValue.map(value -> value.multiply(price.price().subtract(price.previousClose()))
                                .divide(price.price(), MathContext.DECIMAL64)));
    }

    static PositionView closed(Position position) {
        return new PositionView(position, Optional.empty(), Optional.empty(), Optional.empty());
    }
}

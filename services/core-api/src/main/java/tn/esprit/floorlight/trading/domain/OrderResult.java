package tn.esprit.floorlight.trading.domain;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Le résultat d'un ordre (EXT-76, docs/formules.md F-TRD-15), en devise de cotation : les
 * exécutions de la position sont rejouées dans l'ordre, au prix moyen pondéré (F-TRD-08).
 *
 * <ul>
 *   <li>vente : réalisé = Σ (prix de vente − prix moyen d'entrée du moment) × quantité ;
 *   <li>achat : latent = (dernier prix − prix moyen d'achat de l'ordre) × quantité achetée ;
 *   <li>rien d'exécuté : aucun résultat.
 * </ul>
 *
 * Les frais de l'ordre sont à part : le résultat net les retire.
 *
 * @param entryPrice prix moyen d'entrée : celui de la position au moment de la vente, ou celui de l'achat
 * @param exitPrice prix moyen de sortie (vente) ou dernier prix (achat) ; vide sans dernier prix
 * @param grossAmount (sortie − entrée) × quantité, avant frais
 * @param fees frais de courtage de l'ordre
 * @param ratio montant brut rapporté au coût d'entrée de la quantité
 */
public record OrderResult(
        Kind kind,
        BigDecimal quantity,
        BigDecimal entryPrice,
        Optional<BigDecimal> exitPrice,
        Optional<BigDecimal> grossAmount,
        BigDecimal fees,
        Optional<BigDecimal> ratio) {

    /** Réalisé (vente), latent (achat encore détenu ou non), ou rien à mesurer. */
    public enum Kind {
        REALIZED,
        LATENT,
        NONE
    }

    private static final MathContext PRECISION = new MathContext(20, RoundingMode.HALF_EVEN);
    private static final int PRICE_SCALE = 10;

    public Optional<BigDecimal> netAmount() {
        return grossAmount.map(gross -> gross.subtract(fees));
    }

    /**
     * @param positionExecutions les exécutions de l'instrument dans le portefeuille, dans l'ordre
     * @param lastPrice le dernier prix, pour le résultat latent d'un achat
     */
    public static OrderResult of(
            UUID orderId, OrderSide side, List<Execution> positionExecutions, Optional<BigDecimal> lastPrice) {
        BigDecimal held = BigDecimal.ZERO;
        BigDecimal average = BigDecimal.ZERO;
        BigDecimal quantity = BigDecimal.ZERO;
        BigDecimal entryCost = BigDecimal.ZERO;
        BigDecimal exitValue = BigDecimal.ZERO;
        BigDecimal fees = BigDecimal.ZERO;
        for (Execution execution : positionExecutions) {
            boolean isOfOrder = execution.orderId().equals(orderId);
            BigDecimal size = execution.quantity();
            if (execution.side() == OrderSide.BUY) {
                BigDecimal total = held.add(size);
                average = held.multiply(average)
                        .add(size.multiply(execution.price()))
                        .divide(total, PRECISION);
                held = total;
                if (isOfOrder) {
                    entryCost = entryCost.add(size.multiply(execution.price()));
                }
            } else {
                if (isOfOrder) {
                    entryCost = entryCost.add(size.multiply(average));
                    exitValue = exitValue.add(size.multiply(execution.price()));
                }
                held = held.subtract(size);
                if (held.signum() <= 0) {
                    held = BigDecimal.ZERO;
                    average = BigDecimal.ZERO;
                }
            }
            if (isOfOrder) {
                quantity = quantity.add(size);
                fees = fees.add(execution.commission());
            }
        }
        if (quantity.signum() == 0) {
            return new OrderResult(
                    Kind.NONE, quantity, BigDecimal.ZERO, Optional.empty(), Optional.empty(), fees, Optional.empty());
        }
        BigDecimal entryPrice = entryCost.divide(quantity, PRICE_SCALE, RoundingMode.HALF_EVEN);
        if (side == OrderSide.SELL) {
            BigDecimal gross = exitValue.subtract(entryCost);
            return new OrderResult(
                    Kind.REALIZED,
                    quantity,
                    entryPrice,
                    Optional.of(exitValue.divide(quantity, PRICE_SCALE, RoundingMode.HALF_EVEN)),
                    Optional.of(gross),
                    fees,
                    Optional.of(gross.divide(entryCost, PRECISION)));
        }
        BigDecimal bought = quantity;
        BigDecimal cost = entryCost;
        Optional<BigDecimal> gross =
                lastPrice.map(price -> price.subtract(entryPrice).multiply(bought));
        return new OrderResult(
                Kind.LATENT,
                bought,
                entryPrice,
                lastPrice,
                gross,
                fees,
                gross.map(amount -> amount.divide(cost, PRECISION)));
    }
}

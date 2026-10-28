package tn.esprit.floorlight.portfolio;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Une exécution inscrite au portefeuille (TRD-03), publiée dans la transaction de l'exécution : de
 * quoi mesurer le portefeuille juste avant et juste après (RSK-04). Montants dans la devise du
 * portefeuille.
 *
 * @param unitValue montant réglé par unité, hors frais : la valeur d'une unité au moment de
 *     l'exécution
 * @param quantityBefore quantité détenue avant (0 sans position)
 */
public record TradeRecorded(
        UUID portfolioId,
        UUID ownerId,
        UUID executionId,
        String symbol,
        TradeSide side,
        BigDecimal quantity,
        BigDecimal unitValue,
        BigDecimal cashBefore,
        BigDecimal cashAfter,
        BigDecimal quantityBefore,
        BigDecimal quantityAfter,
        Instant executedAt) {}

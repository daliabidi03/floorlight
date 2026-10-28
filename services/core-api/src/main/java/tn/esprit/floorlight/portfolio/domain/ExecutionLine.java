package tn.esprit.floorlight.portfolio.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Ce que le journal garde d'une exécution, à côté du montant converti.
 *
 * @param instrumentAmount montant de la ligne dans la devise de cotation (montant échangé, ou frais)
 */
public record ExecutionLine(
        UUID executionId,
        String symbol,
        BigDecimal quantity,
        BigDecimal price,
        String priceCurrency,
        BigDecimal instrumentAmount,
        ConversionTrace conversion,
        Instant executedAt) {}

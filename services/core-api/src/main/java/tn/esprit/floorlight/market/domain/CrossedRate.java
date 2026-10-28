package tn.esprit.floorlight.market.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/** Taux obtenu à partir d'une ou deux cotations de paires, avec ce qui a servi à le calculer. */
public record CrossedRate(BigDecimal rate, List<String> pairs, QuoteSource source, Instant quotedAt) {

    public CrossedRate {
        pairs = List.copyOf(pairs);
    }
}

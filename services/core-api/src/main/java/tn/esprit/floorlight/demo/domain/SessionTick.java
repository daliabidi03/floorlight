package tn.esprit.floorlight.demo.domain;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Une cotation rejouée dans une séance : le prix de cet instant et la séance jusque-là (plus haut,
 * plus bas, volume), comme les publie market-engine.
 */
public record SessionTick(
        String symbol,
        Instant at,
        BigDecimal price,
        BigDecimal previousClose,
        BigDecimal open,
        BigDecimal high,
        BigDecimal low,
        long volume) {}

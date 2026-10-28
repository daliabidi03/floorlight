package tn.esprit.floorlight.market;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Objects;

/**
 * Taux de change du moment : 1 unité de {@code from} vaut {@code rate} unités de {@code to}
 * (ADR-012 D2). Tracé avec chaque conversion.
 *
 * @param pairs paires du catalogue utilisées (une, ou deux par le dollar), vide pour une même devise
 * @param source origine la moins fiable des cotations utilisées : {@code SIMULATED} l'emporte
 * @param quotedAt instant le plus ancien des cotations utilisées
 */
public record ExchangeRate(
        String from, String to, BigDecimal rate, List<String> pairs, String source, Instant quotedAt) {

    public ExchangeRate {
        Objects.requireNonNull(from, "from");
        Objects.requireNonNull(to, "to");
        Objects.requireNonNull(rate, "rate");
        pairs = List.copyOf(pairs);
    }
}

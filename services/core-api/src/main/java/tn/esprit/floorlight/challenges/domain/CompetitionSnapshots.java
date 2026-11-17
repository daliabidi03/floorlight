package tn.esprit.floorlight.challenges.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Valeurs relevées des portefeuilles de concours (port du domaine, réalisé en SQL). */
public interface CompetitionSnapshots {

    /** Un relevé ; un second relevé au même instant pour le même portefeuille est ignoré. */
    void add(UUID portfolioId, Instant takenAt, BigDecimal totalValue);

    /** Les valeurs de chaque portefeuille, dans l'ordre du temps, jusqu'à {@code until} compris. */
    Map<UUID, List<BigDecimal>> valuesOf(Collection<UUID> portfolioIds, Instant until);

    /** Le dernier relevé de chaque jour (UTC), dans l'ordre du temps : de quoi un Sharpe quotidien. */
    Map<UUID, List<BigDecimal>> dailyValuesOf(Collection<UUID> portfolioIds, Instant until);
}

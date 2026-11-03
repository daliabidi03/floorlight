package tn.esprit.floorlight.challenges.domain;

import java.time.Instant;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * L'historique daté d'un compte, mesure par mesure (ADR-026 D5) : une date par événement compté.
 * Une mesure absente ne compte aucun événement.
 */
public record AccountHistory(Map<Measure, List<Instant>> events) {

    public AccountHistory {
        Map<Measure, List<Instant>> copy = new EnumMap<>(Measure.class);
        events.forEach((measure, dates) -> copy.put(measure, List.copyOf(dates)));
        events = Map.copyOf(copy);
    }

    public List<Instant> eventsOf(Measure measure) {
        return events.getOrDefault(measure, List.of());
    }
}

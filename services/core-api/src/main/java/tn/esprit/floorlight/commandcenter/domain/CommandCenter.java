package tn.esprit.floorlight.commandcenter.domain;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/**
 * Tout le Command Center d'un utilisateur, lu en une fois (EXT-243, B.7).
 *
 * @param pulse vide si market-engine ne répond pas
 * @param position vide pour un rôle sans portefeuille
 */
public record CommandCenter(
        Instant generatedAt,
        Optional<MarketPulse> pulse,
        Optional<PositionGlance> position,
        List<RadarEvent> radar,
        List<NextStep> nextSteps,
        Intelligence intelligence) {

    public CommandCenter {
        radar = List.copyOf(radar);
        nextSteps = List.copyOf(nextSteps);
    }
}

package tn.esprit.floorlight.shared.infrastructure;

import java.time.Instant;
import java.util.Optional;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.shared.DemoReplayProfile;
import tn.esprit.floorlight.shared.ReplayedInstant;

/** Sur la plateforme, aucun instant rejoué : market-engine juge à son heure à lui. */
@Component
@Profile("!" + DemoReplayProfile.NAME)
class LiveInstant implements ReplayedInstant {

    @Override
    public Optional<Instant> current() {
        return Optional.empty();
    }
}

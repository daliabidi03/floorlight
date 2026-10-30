package tn.esprit.floorlight.shared.infrastructure;

import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import tn.esprit.floorlight.shared.DemoReplayProfile;

/**
 * Horloge UTC unique (CLAUDE.md §3) ; les tests la remplacent pour simuler le temps qui passe, et
 * le rejeu des clients de démonstration (profil {@code demo-replay}, ADR-017) par son horloge.
 */
@Configuration
@Profile("!" + DemoReplayProfile.NAME)
class ClockConfiguration {

    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }
}

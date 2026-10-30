package tn.esprit.floorlight.demo.infrastructure;

import java.time.Clock;
import java.time.Instant;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.web.client.RestClient;
import tn.esprit.floorlight.shared.DemoReplayProfile;
import tn.esprit.floorlight.shared.ReplayedInstant;

/**
 * Ce qui change dans le processus de rejeu des clients de démonstration (profil {@code
 * demo-replay}, ADR-017) : l'horloge rejouée, l'instant rejoué transmis à market-engine, et les
 * mesures de risque après exécution et l'évaluation des ordres en attente faites dans le fil
 * appelant (le rejeu ne passe à l'instant suivant qu'une fois tout jugé : le résultat ne dépend
 * pas de la vitesse de la machine).
 */
@Configuration(proxyBeanMethods = false)
@Profile(DemoReplayProfile.NAME)
class DemoReplayConfiguration {

    /** L'unique horloge du processus ({@link Clock}), que le rejeu déplace ({@code ReplayTime}). */
    @Bean
    ReplayClock replayClock() {
        return new ReplayClock(Instant.now());
    }

    @Bean
    ReplayedInstant replayedInstant(ReplayClock replayClock) {
        return () -> Optional.of(replayClock.instant());
    }

    @Bean(defaultCandidate = false)
    ThreadPoolTaskExecutor riskReviewExecutor() {
        return new InlineTaskExecutor();
    }

    /** Les ordres en attente sont évalués dans le fil de la cotation, à son instant rejoué. */
    @Bean(defaultCandidate = false)
    ThreadPoolTaskExecutor pendingOrdersExecutor() {
        return new InlineTaskExecutor();
    }

    /** Les clients appellent l'API de ce processus, comme un navigateur appelle la plateforme. */
    @Bean
    RestClient demoPlatformRestClient(@Value("${server.port}") int port) {
        return RestClient.builder().baseUrl("http://localhost:" + port).build();
    }
}

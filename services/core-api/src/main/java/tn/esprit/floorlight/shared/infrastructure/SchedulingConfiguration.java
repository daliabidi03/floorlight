package tn.esprit.floorlight.shared.infrastructure;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;

/**
 * Tâches planifiées : envois différés des cotations, fermeture des connexions WebSocket expirées,
 * battements de cœur STOMP. Un seul ordonnanceur, nommé « taskScheduler » (nom attendu par
 * {@code @Scheduled}).
 */
@Configuration
@EnableScheduling
class SchedulingConfiguration {

    private static final int POOL_SIZE = 2;

    @Bean(name = "taskScheduler")
    ThreadPoolTaskScheduler taskScheduler() {
        ThreadPoolTaskScheduler scheduler = new ThreadPoolTaskScheduler();
        scheduler.setPoolSize(POOL_SIZE);
        scheduler.setThreadNamePrefix("floorlight-scheduler-");
        return scheduler;
    }
}

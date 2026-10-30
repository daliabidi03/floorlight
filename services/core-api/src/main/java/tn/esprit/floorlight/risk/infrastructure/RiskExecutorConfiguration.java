package tn.esprit.floorlight.risk.infrastructure;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import tn.esprit.floorlight.shared.DemoReplayProfile;

/**
 * Fil des mesures de risque après exécution : un seul, hors du fil de l'exécution (l'appel à
 * market-engine ne la retarde jamais). Injecté seulement quand on le demande par son nom.
 */
@Configuration(proxyBeanMethods = false)
@Profile("!" + DemoReplayProfile.NAME)
class RiskExecutorConfiguration {

    private static final int QUEUE_CAPACITY = 10_000;

    @Bean(defaultCandidate = false)
    ThreadPoolTaskExecutor riskReviewExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(1);
        executor.setMaxPoolSize(1);
        executor.setQueueCapacity(QUEUE_CAPACITY);
        executor.setThreadNamePrefix("risque-apres-ordre-");
        executor.setWaitForTasksToCompleteOnShutdown(true);
        return executor;
    }
}

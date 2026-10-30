package tn.esprit.floorlight.trading.infrastructure;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import tn.esprit.floorlight.shared.DemoReplayProfile;

/**
 * Fil d'évaluation des ordres en attente : un seul, pour que deux évaluations d'un même ordre ne
 * se chevauchent jamais ; la file absorbe les rafales de prix. Injecté seulement quand on le
 * demande par son nom : il ne remplace jamais l'exécuteur par défaut de l'application.
 */
@Configuration(proxyBeanMethods = false)
@Profile("!" + DemoReplayProfile.NAME)
class PendingOrdersExecutorConfiguration {

    private static final int QUEUE_CAPACITY = 10_000;

    @Bean(defaultCandidate = false)
    ThreadPoolTaskExecutor pendingOrdersExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(1);
        executor.setMaxPoolSize(1);
        executor.setQueueCapacity(QUEUE_CAPACITY);
        executor.setThreadNamePrefix("ordres-en-attente-");
        executor.setWaitForTasksToCompleteOnShutdown(true);
        return executor;
    }
}

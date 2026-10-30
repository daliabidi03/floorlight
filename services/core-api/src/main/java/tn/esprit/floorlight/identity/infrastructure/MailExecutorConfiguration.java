package tn.esprit.floorlight.identity.infrastructure;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/**
 * Fil des e-mails de l'identité : un seul, à part. L'envoi ne retarde jamais une réponse, et ne
 * prend ni l'ordonnanceur ni les fils des WebSocket. Injecté seulement par son nom : auparavant,
 * le premier exécuteur trouvé était pris, ce qui dépendait des autres exécuteurs présents (le
 * processus de rejeu des clients de démonstration ne démarrait pas, ADR-017).
 */
@Configuration(proxyBeanMethods = false)
class MailExecutorConfiguration {

    private static final int QUEUE_CAPACITY = 1_000;

    @Bean(defaultCandidate = false)
    ThreadPoolTaskExecutor identityMailExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(1);
        executor.setMaxPoolSize(1);
        executor.setQueueCapacity(QUEUE_CAPACITY);
        executor.setThreadNamePrefix("courriels-");
        executor.setWaitForTasksToCompleteOnShutdown(true);
        return executor;
    }
}

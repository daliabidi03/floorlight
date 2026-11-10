package tn.esprit.floorlight.notifications.infrastructure;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/** Le fil des e-mails de notification : un seul, à part, injecté par son nom (ADR-017). */
@Configuration(proxyBeanMethods = false)
class NotificationMailConfiguration {

    private static final int QUEUE_CAPACITY = 5_000;

    @Bean(defaultCandidate = false)
    ThreadPoolTaskExecutor notificationMailExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(1);
        executor.setMaxPoolSize(1);
        executor.setQueueCapacity(QUEUE_CAPACITY);
        executor.setThreadNamePrefix("courriels-notifications-");
        executor.setWaitForTasksToCompleteOnShutdown(true);
        return executor;
    }
}

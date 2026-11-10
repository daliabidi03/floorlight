package tn.esprit.floorlight.shared.infrastructure;

import jakarta.annotation.PreDestroy;
import java.util.concurrent.Executor;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.AsyncConfigurer;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/**
 * Les écouteurs d'événements entre modules ({@code @ApplicationModuleListener}, ADR-052 D1) et le
 * déclenchement des alertes de prix s'exécutent sur ce petit groupe de fils, nommé ici : ni
 * l'ordonnanceur, ni le fil des e-mails, ni celui des WebSocket. Aucun exécuteur n'est publié comme
 * bean : les autres injections d'exécuteurs ne changent pas (ADR-017).
 */
@Configuration(proxyBeanMethods = false)
@EnableAsync
class AsyncEventsConfiguration implements AsyncConfigurer {

    private static final int CORE_THREADS = 2;
    private static final int MAX_THREADS = 4;
    private static final int QUEUE_CAPACITY = 2_000;

    private final ThreadPoolTaskExecutor executor = createExecutor();

    @Override
    public Executor getAsyncExecutor() {
        return executor;
    }

    /** Le groupe n'est pas un bean : il s'arrête ici, après avoir fini ses tâches en cours. */
    @PreDestroy
    void shutdown() {
        executor.shutdown();
    }

    private static ThreadPoolTaskExecutor createExecutor() {
        ThreadPoolTaskExecutor pool = new ThreadPoolTaskExecutor();
        pool.setCorePoolSize(CORE_THREADS);
        pool.setMaxPoolSize(MAX_THREADS);
        pool.setQueueCapacity(QUEUE_CAPACITY);
        pool.setThreadNamePrefix("evenements-");
        pool.setWaitForTasksToCompleteOnShutdown(true);
        pool.initialize();
        return pool;
    }
}

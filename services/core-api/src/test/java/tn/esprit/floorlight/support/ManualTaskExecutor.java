package tn.esprit.floorlight.support;

import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;
import org.springframework.core.task.TaskExecutor;

/**
 * Exécuteur des tests : garde les tâches au lieu de les lancer ; le test les déroule lui-même,
 * hors de toute transaction, comme le ferait un fil à part.
 */
public class ManualTaskExecutor implements TaskExecutor {

    private final Queue<Runnable> pending = new ConcurrentLinkedQueue<>();

    @Override
    public void execute(Runnable task) {
        pending.add(task);
    }

    public int pendingCount() {
        return pending.size();
    }

    /** Déroule les tâches en attente, dans l'ordre d'arrivée. */
    public void runPending() {
        Runnable task;
        while ((task = pending.poll()) != null) {
            task.run();
        }
    }

    /** Déroule la plus ancienne tâche en attente, seule : celles qu'elle ajoute attendent leur tour. */
    public void runNext() {
        Runnable task = pending.poll();
        if (task == null) {
            throw new IllegalStateException("Aucune tâche en attente");
        }
        task.run();
    }

    /** Oublie les tâches laissées par les autres tests. */
    public void discardPending() {
        pending.clear();
    }
}

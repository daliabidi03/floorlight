package tn.esprit.floorlight.demo.infrastructure;

import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/**
 * Exécuteur des mesures de risque après exécution, dans le processus de rejeu (ADR-017) : chaque
 * mesure se fait dans le fil de l'ordre, avant que le rejeu passe à l'instant suivant. Le résultat
 * ne dépend donc pas de la vitesse de la machine. Même type que l'exécuteur de la plateforme, pour
 * que la configuration de Spring reste la même (exécuteur d'application compris).
 */
final class InlineTaskExecutor extends ThreadPoolTaskExecutor {

    @Override
    public void execute(Runnable task) {
        task.run();
    }
}

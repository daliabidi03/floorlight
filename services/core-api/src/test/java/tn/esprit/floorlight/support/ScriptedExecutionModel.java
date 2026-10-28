package tn.esprit.floorlight.support;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedDeque;
import java.util.function.Function;
import tn.esprit.floorlight.trading.domain.ExecutionModel;
import tn.esprit.floorlight.trading.domain.ExecutionQuery;
import tn.esprit.floorlight.trading.domain.SimulatedFill;
import tn.esprit.floorlight.trading.domain.SimulationOutcome;
import tn.esprit.floorlight.trading.domain.WaitReason;

/**
 * Modèle d'exécution des tests : market-engine (et son modèle Python, testé de son côté) ne tourne
 * pas. Par défaut tout s'exécute au prix donné, sans frais ; un test peut prévoir les réponses
 * suivantes pour un instrument, une par appel, ou simuler une panne. Les réponses sont rangées par
 * instrument : une évaluation en arrière-plan d'un autre test ne peut pas prendre celles d'un test.
 */
public class ScriptedExecutionModel implements ExecutionModel {

    public static final String MODEL_VERSION = "test";

    private final Map<String, Deque<Function<ExecutionQuery, SimulationOutcome>>> scripts = new ConcurrentHashMap<>();
    private final List<ExecutionQuery> queries = Collections.synchronizedList(new ArrayList<>());
    private volatile boolean isUnavailable;

    /** Prochaine réponse pour cet instrument : exécution complète au prix et aux frais donnés. */
    public void thenFill(String symbol, String price, String commission) {
        then(symbol, query -> fill(query, query.quantity(), new BigDecimal(price), new BigDecimal(commission)));
    }

    /** Prochaine réponse pour cet instrument : l'ordre attend. */
    public void thenWait(String symbol, WaitReason reason) {
        then(symbol, query -> outcome(Optional.empty(), Optional.of(reason), false));
    }

    /** Prochaine réponse pour cet instrument, quelconque (ex. attendre un autre fil avant de répondre). */
    public void then(String symbol, Function<ExecutionQuery, SimulationOutcome> answer) {
        scripts.computeIfAbsent(symbol, ignored -> new ConcurrentLinkedDeque<>())
                .add(answer);
    }

    public void setUnavailable(boolean unavailable) {
        isUnavailable = unavailable;
    }

    public List<ExecutionQuery> queries() {
        return List.copyOf(queries);
    }

    public void reset() {
        scripts.clear();
        queries.clear();
        isUnavailable = false;
    }

    @Override
    public SimulationOutcome simulate(ExecutionQuery query) {
        if (isUnavailable) {
            throw new ExecutionModelUnavailable("market-engine absent (test)", null);
        }
        queries.add(query);
        Deque<Function<ExecutionQuery, SimulationOutcome>> script = scripts.get(query.symbol());
        Function<ExecutionQuery, SimulationOutcome> next = script == null ? null : script.poll();
        return next != null ? next.apply(query) : fill(query, query.quantity(), query.price(), BigDecimal.ZERO);
    }

    public static SimulationOutcome fill(
            ExecutionQuery query, BigDecimal quantity, BigDecimal price, BigDecimal commission) {
        SimulatedFill fill = new SimulatedFill(
                quantity, price, quantity.multiply(price), commission, BigDecimal.ZERO, BigDecimal.ZERO);
        return outcome(Optional.of(fill), Optional.empty(), query.isStopTriggered());
    }

    private static SimulationOutcome outcome(
            Optional<SimulatedFill> fill, Optional<WaitReason> reason, boolean triggered) {
        return new SimulationOutcome(
                fill, reason, triggered, MODEL_VERSION, 1, Instant.now().plus(2, ChronoUnit.HOURS));
    }
}

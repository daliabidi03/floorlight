package tn.esprit.floorlight.audit.application;

import java.time.Clock;
import java.time.Instant;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.audit.ExternalActionRecorded;
import tn.esprit.floorlight.audit.domain.ExternalAuditEvents;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;
import tn.esprit.floorlight.shared.InternalCallers;

/**
 * Actions d'audit des autres services (ADR-007 D12) : inscrites dans le même journal chaîné que
 * celles de core-api, une seule fois chacune, sur une liste fermée d'actions autorisées.
 */
@Service
public class ExternalAuditService {

    /** Actions qu'un autre service peut inscrire ; les suivantes arrivent phase par phase. */
    static final Set<AuditAction> EXTERNAL_ACTIONS = EnumSet.of(
            AuditAction.SIMULATION_SETTINGS_CHANGED,
            AuditAction.SIMULATION_PARAMETERS_CHANGED,
            AuditAction.EXECUTION_PARAMETERS_CHANGED,
            AuditAction.ISLAMIC_SCREENING_CHANGED,
            AuditAction.NEWS_FEED_CREATED,
            AuditAction.NEWS_FEED_UPDATED,
            AuditAction.NEWS_FEED_STATUS_CHANGED,
            AuditAction.INSTRUMENT_CREATED,
            AuditAction.INSTRUMENT_UPDATED,
            AuditAction.INSTRUMENT_STATUS_CHANGED,
            AuditAction.DATA_SOURCE_UPDATED,
            AuditAction.DATA_REFRESH_REQUESTED,
            AuditAction.MARKET_SCENARIO_CREATED,
            AuditAction.MARKET_SCENARIO_UPDATED,
            AuditAction.MARKET_SCENARIO_ARCHIVED,
            AuditAction.MARKET_SCENARIO_RESTORED,
            AuditAction.GAME_LEVEL_UPDATED,
            AuditAction.GAME_LEVEL_ENABLED,
            AuditAction.GAME_LEVEL_DISABLED,
            AuditAction.GAME_LEVEL_ACCESS_CHANGED,
            AuditAction.GAME_PROGRESS_RESET,
            AuditAction.GAME_LEVEL_PASSED,
            AuditAction.STRESS_SCENARIO_CREATED,
            AuditAction.STRESS_SCENARIO_UPDATED,
            AuditAction.STRESS_SCENARIO_ARCHIVED,
            AuditAction.STRESS_SCENARIO_RESTORED,
            AuditAction.STRESS_THRESHOLD_CHANGED,
            AuditAction.STRESS_TEST_PUBLISHED,
            AuditAction.STRESS_TEST_UNPUBLISHED,
            AuditAction.AI_MODEL_TRAINED,
            AuditAction.AI_MODEL_ACTIVATED,
            AuditAction.AI_ANALYSIS_STARTED,
            AuditAction.AI_DATASET_EXCLUDED,
            AuditAction.AI_DATASET_USED);

    private final InternalCallers internalCallers;
    private final ExternalAuditEvents receivedEvents;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    ExternalAuditService(
            InternalCallers internalCallers,
            ExternalAuditEvents receivedEvents,
            ApplicationEventPublisher events,
            Clock clock) {
        this.internalCallers = internalCallers;
        this.receivedEvents = receivedEvents;
        this.events = events;
        this.clock = clock;
    }

    /** Action reçue d'un service ; {@code occurredAt} est l'instant de l'action chez lui. */
    public record ExternalAuditEvent(
            UUID eventId,
            String service,
            Instant occurredAt,
            UUID actorId,
            List<String> actorRoles,
            String action,
            String targetType,
            String targetId,
            Map<String, String> details) {}

    /**
     * Inscrit l'action au journal (dans la même transaction que la trace de sa réception) ; faux si
     * elle avait déjà été reçue.
     */
    @Transactional
    public boolean record(String presentedToken, ExternalAuditEvent event) {
        if (!internalCallers.isTrusted(presentedToken)) {
            throw new BusinessException(
                    Kind.AUTHENTICATION_FAILED, "INTERNAL_CALLER_UNKNOWN", "Appelant interne inconnu.");
        }
        AuditAction action = allowedAction(event.action());
        if (!receivedEvents.registerIfNew(event.eventId(), event.service(), clock.instant())) {
            return false;
        }
        Map<String, String> details = new HashMap<>(event.details());
        details.put("service", event.service());
        details.put("occurredAt", event.occurredAt().toString());
        events.publishEvent(new AuditableAction(
                event.actorId(),
                Set.copyOf(event.actorRoles()),
                action,
                event.targetType(),
                event.targetId(),
                details));
        events.publishEvent(
                new ExternalActionRecorded(event.service(), action.name(), event.actorId(), event.details()));
        return true;
    }

    private static AuditAction allowedAction(String name) {
        return EXTERNAL_ACTIONS.stream()
                .filter(action -> action.name().equals(name))
                .findFirst()
                .orElseThrow(() -> new BusinessException(
                        Kind.INVALID_REQUEST,
                        "AUDIT_ACTION_NOT_ALLOWED",
                        "Action d'audit non autorisée pour un autre service : " + name + "."));
    }
}

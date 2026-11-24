package tn.esprit.floorlight.notifications.application;

import java.util.Map;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.audit.ExternalActionRecorded;
import tn.esprit.floorlight.challenges.CompetitionFinished;
import tn.esprit.floorlight.identity.SecurityNotice;
import tn.esprit.floorlight.jobs.JobFinished;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.notifications.domain.JobFamily;
import tn.esprit.floorlight.notifications.domain.NotificationDraft;
import tn.esprit.floorlight.notifications.domain.NotificationTexts;
import tn.esprit.floorlight.trading.OrderNotice;

/**
 * Les faits des autres modules, devenus notifications (EXT-53, ADR-052 D2). Chaque écouteur s'exécute
 * après la validation du fait, dans sa propre transaction et sur un fil à part : une notification qui
 * échoue n'annule jamais un ordre, et l'événement reste dans le registre {@code event_publication}.
 */
@Component
class NotificationSources {

    /** L'action d'audit envoyée par market-engine quand un niveau est réussi. */
    static final String GAME_LEVEL_PASSED = "GAME_LEVEL_PASSED";

    private final NotificationCenter center;
    private final InstrumentCatalogue catalogue;

    NotificationSources(NotificationCenter center, InstrumentCatalogue catalogue) {
        this.center = center;
        this.catalogue = catalogue;
    }

    @ApplicationModuleListener
    void onOrder(OrderNotice notice) {
        // Une protection ne connaît pas la devise de l'instrument : le catalogue la donne
        String currency = notice.currency() != null
                ? notice.currency()
                : catalogue.find(notice.symbol()).map(InstrumentTerms::currency).orElse(null);
        NotificationDraft draft = switch (notice.kind()) {
            case EXECUTED ->
                NotificationTexts.orderExecuted(
                        notice.ownerId(),
                        notice.portfolioId(),
                        notice.isBuy(),
                        notice.quantity(),
                        notice.symbol(),
                        notice.price(),
                        currency);
            case REJECTED ->
                NotificationTexts.orderRejected(
                        notice.ownerId(),
                        notice.portfolioId(),
                        notice.isBuy(),
                        notice.quantity(),
                        notice.symbol(),
                        notice.detail());
            case SUSPENDED ->
                NotificationTexts.orderSuspended(
                        notice.ownerId(),
                        notice.portfolioId(),
                        notice.isBuy(),
                        notice.quantity(),
                        notice.symbol(),
                        notice.detail());
            case STOP_TRIGGERED ->
                NotificationTexts.stopTriggered(
                        notice.ownerId(),
                        notice.portfolioId(),
                        notice.detail(),
                        notice.isBuy(),
                        notice.quantity(),
                        notice.symbol(),
                        notice.price(),
                        currency);
        };
        center.deliver(draft);
    }

    @ApplicationModuleListener
    void onJob(JobFinished finished) {
        JobFamily.of(finished.kind())
                .ifPresent(family -> center.deliver(NotificationTexts.jobFinished(
                        finished.ownerId(), family, finished.isSucceeded(), finished.message())));
    }

    @ApplicationModuleListener
    void onCompetition(CompetitionFinished finished) {
        finished.results()
                .forEach(result -> center.deliver(NotificationTexts.competitionResult(
                        result.userId(),
                        finished.competitionId(),
                        finished.title(),
                        result.rank(),
                        result.participants())));
    }

    @ApplicationModuleListener
    void onSecurity(SecurityNotice notice) {
        NotificationDraft draft = switch (notice.kind()) {
            case NEW_LOGIN -> NotificationTexts.newLogin(notice.userId(), notice.detail());
            case TOTP_ENABLED -> NotificationTexts.totpChanged(notice.userId(), true);
            case TOTP_DISABLED -> NotificationTexts.totpChanged(notice.userId(), false);
        };
        center.deliver(draft);
    }

    /** Un niveau réussi dans la Salle des jeux (market-engine, boîte d'envoi d'audit). */
    @ApplicationModuleListener
    void onExternalAction(ExternalActionRecorded recorded) {
        if (!GAME_LEVEL_PASSED.equals(recorded.action())) {
            return;
        }
        Map<String, String> details = recorded.details();
        center.deliver(NotificationTexts.gameLevelPassed(
                recorded.actorId(),
                Integer.parseInt(details.getOrDefault("position", "0")),
                details.getOrDefault("title", ""),
                details.get("score"),
                details.get("nextTitle")));
    }
}

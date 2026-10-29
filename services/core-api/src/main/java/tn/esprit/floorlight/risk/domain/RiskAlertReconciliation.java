package tn.esprit.floorlight.risk.domain;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Accorde les alertes ouvertes d'un portefeuille avec un contrôle de ses limites (RSK-04) : une
 * limite nouvellement dépassée ouvre une alerte ; une limite toujours dépassée met l'alerte à jour, et
 * l'aggrave si la part passe de l'avertissement au blocage ; une limite repassée sous ses seuils
 * referme l'alerte. Une alerte de VaR ne se referme que si la VaR a été mesurée.
 */
public final class RiskAlertReconciliation {

    private RiskAlertReconciliation() {}

    public static AlertChanges reconcile(
            UUID portfolioId,
            UUID ownerId,
            List<RiskAlert> open,
            LimitBreaches.LimitEvaluation evaluation,
            AlertCause cause,
            Instant now) {
        List<RiskAlert> updated = new ArrayList<>();
        List<RiskAlert> escalated = new ArrayList<>();
        List<RiskAlert> resolved = new ArrayList<>();
        for (RiskAlert alert : open) {
            evaluation.breaches().stream()
                    .filter(alert::concerns)
                    .findFirst()
                    .ifPresentOrElse(
                            breach -> {
                                boolean isEscalation = alert.severity() == LimitSeverity.WARN
                                        && breach.rule().severity() == LimitSeverity.BLOCK;
                                alert.stillBreached(breach, now);
                                updated.add(alert);
                                if (isEscalation) {
                                    escalated.add(alert);
                                }
                            },
                            () -> {
                                if (alert.kind() != RiskLimitKind.MAX_DAILY_VAR || evaluation.isVarMeasured()) {
                                    alert.resolve(now);
                                    resolved.add(alert);
                                }
                            });
        }
        List<RiskAlert> opened = evaluation.breaches().stream()
                .filter(breach -> open.stream().noneMatch(alert -> alert.concerns(breach)))
                .map(breach -> RiskAlert.open(portfolioId, ownerId, breach, cause, now))
                .toList();
        return new AlertChanges(opened, updated, escalated, resolved);
    }

    /**
     * Ce que le contrôle a changé.
     *
     * @param escalated alertes toujours ouvertes dont la part a franchi le seuil de blocage (comprises
     *     aussi dans {@code updated})
     */
    public record AlertChanges(
            List<RiskAlert> opened, List<RiskAlert> updated, List<RiskAlert> escalated, List<RiskAlert> resolved) {

        public AlertChanges {
            opened = List.copyOf(opened);
            updated = List.copyOf(updated);
            escalated = List.copyOf(escalated);
            resolved = List.copyOf(resolved);
        }

        public boolean isNoticeable() {
            return !opened.isEmpty() || !escalated.isEmpty() || !resolved.isEmpty();
        }

        /** Alertes à annoncer au client : nouvelles, ou passées au blocage. */
        public int newlySerious() {
            return opened.size() + escalated.size();
        }
    }
}

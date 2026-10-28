package tn.esprit.floorlight.risk.api;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import tn.esprit.floorlight.risk.domain.AlertCause;
import tn.esprit.floorlight.risk.domain.LimitSeverity;
import tn.esprit.floorlight.risk.domain.RiskAlert;
import tn.esprit.floorlight.risk.domain.RiskAlertText;
import tn.esprit.floorlight.risk.domain.RiskLimitKind;

/** Contrat des alertes de risque (RSK-04). Parts en texte décimal : « 0.452000 » = 45,2 %. */
final class RiskAlertContracts {

    private RiskAlertContracts() {}

    record RiskAlertResponse(
            UUID id,
            RiskLimitKind kind,

            @Schema(
                    description = "Instrument, classe d'actifs ou devise ; null : la VaR du portefeuille",
                    types = {"string", "null"})
            String subject,

            LimitSeverity severity,

            @Schema(description = "Seuil de la limite", example = "0.4000")
            String threshold,

            @Schema(description = "Part mesurée à l'ouverture de l'alerte", example = "0.452000")
            String observedAtOpening,

            @Schema(description = "Part mesurée au dernier contrôle", example = "0.461000")
            String latestObserved,

            @Schema(
                    description = "AFTER_TRADE : après un ordre ; MARKET_MOVE : par l'évolution des cours ;"
                            + " LIMIT_CHANGE : après un changement de limites")
            AlertCause cause,

            Instant openedAt,
            Instant checkedAt,

            @Schema(
                    description = "null : toujours ouverte",
                    types = {"string", "null"})
            Instant resolvedAt,

            @Schema(
                    description = "null : pas encore lue",
                    types = {"string", "null"})
            Instant acknowledgedAt,

            boolean isOpen,

            @Schema(description = "La mesure face à la limite, en langage simple")
            String message,

            @Schema(
                    description = "Ce que le client peut faire ; null une fois l'alerte refermée",
                    types = {"string", "null"})
            String advice) {

        static RiskAlertResponse from(RiskAlert alert) {
            return new RiskAlertResponse(
                    alert.id(),
                    alert.kind(),
                    alert.subject().orElse(null),
                    alert.severity(),
                    alert.threshold().toPlainString(),
                    alert.observedAtOpening().toPlainString(),
                    alert.latestObserved().toPlainString(),
                    alert.cause(),
                    alert.openedAt(),
                    alert.checkedAt(),
                    alert.resolvedAt().orElse(null),
                    alert.acknowledgedAt().orElse(null),
                    alert.isOpen(),
                    RiskAlertText.message(alert),
                    RiskAlertText.advice(alert).orElse(null));
        }
    }

    record RiskAlertsResponse(
            @Schema(
                    description = "Alertes ouvertes, la plus récente d'abord, puis celles refermées depuis la"
                            + " dernière réinitialisation")
            List<RiskAlertResponse> alerts) {

        static RiskAlertsResponse from(List<RiskAlert> alerts) {
            return new RiskAlertsResponse(
                    alerts.stream().map(RiskAlertResponse::from).toList());
        }
    }
}

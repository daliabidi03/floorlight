package tn.esprit.floorlight.risk.api;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import tn.esprit.floorlight.risk.application.PortfolioRiskLight;
import tn.esprit.floorlight.risk.domain.LimitLevel;
import tn.esprit.floorlight.risk.domain.LimitUsage;
import tn.esprit.floorlight.risk.domain.RiskLight;
import tn.esprit.floorlight.risk.domain.RiskLimitKind;

/** Contrat du feu de risque du portefeuille tel qu'il est (RSK-01, ADR-013 D7). */
final class RiskLightContracts {

    private RiskLightContracts() {}

    record CurrentLimitUsageResponse(
            RiskLimitKind kind,

            @Schema(
                    description = "Instrument, classe ou devise mesurés ; null pour la VaR",
                    types = {"string", "null"})
            String subject,

            @Schema(
                    description = "Seuil d'avertissement, en part de la valeur ; null s'il n'y en a pas",
                    types = {"string", "null"},
                    example = "0.4000")
            String warningThreshold,

            @Schema(
                    description = "Seuil de blocage, en part de la valeur ; null s'il n'y en a pas",
                    types = {"string", "null"},
                    example = "0.6000")
            String blockingThreshold,

            @Schema(
                    description = "Part du moment (de la valeur du portefeuille ; VaR : part de la valeur)",
                    example = "0.450000")
            String share,

            @Schema(description = "Score de 0 à 100 : 60 au seuil d'avertissement, 100 au seuil de blocage")
            int score,

            @Schema(description = "Seuil franchi (strictement au-delà)")
            LimitLevel level) {

        static CurrentLimitUsageResponse from(LimitUsage usage) {
            return new CurrentLimitUsageResponse(
                    usage.kind(),
                    usage.subject().orElse(null),
                    usage.levels()
                            .warningThreshold()
                            .map(BigDecimal::toPlainString)
                            .orElse(null),
                    usage.levels()
                            .blockingThreshold()
                            .map(BigDecimal::toPlainString)
                            .orElse(null),
                    usage.after().toPlainString(),
                    usage.scoreAfter(),
                    usage.levelAfter());
        }
    }

    record PortfolioRiskLightResponse(
            @Schema(example = "USD") String referenceCurrency,

            @Schema(description = "De 0 à 100 : le plus fort score d'une limite (F-RSK-11)")
            int score,

            @Schema(
                    description = "Vert sous 60, orange de 60 à 99 (dès un seuil d'avertissement), rouge à 100 (au"
                            + " seuil de blocage ou au-delà)")
            RiskLight light,

            @Schema(description = "Les trois limites les plus sollicitées, en langage simple")
            List<String> reasons,

            @Schema(description = "Chaque limite mesurée, de la plus sollicitée à la moins sollicitée")
            List<CurrentLimitUsageResponse> usages,

            @Schema(
                    description = "Faux : la VaR n'a pas pu être mesurée (historique trop court, calcul"
                            + " indisponible) ; le feu ne juge alors que les parts")
            boolean isVarMeasured,

            @Schema(description = "Instant de la mesure (UTC)")
            Instant measuredAt) {

        static PortfolioRiskLightResponse from(PortfolioRiskLight measured) {
            return new PortfolioRiskLightResponse(
                    measured.referenceCurrency(),
                    measured.light().score(),
                    measured.light().light(),
                    measured.light().reasons(),
                    measured.light().usages().stream()
                            .map(CurrentLimitUsageResponse::from)
                            .toList(),
                    measured.light().isVarMeasured(),
                    measured.measuredAt());
        }
    }
}

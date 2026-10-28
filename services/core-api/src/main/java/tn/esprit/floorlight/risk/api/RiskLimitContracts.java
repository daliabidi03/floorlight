package tn.esprit.floorlight.risk.api;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import tn.esprit.floorlight.risk.application.PortfolioLimits;
import tn.esprit.floorlight.risk.domain.LimitRule;
import tn.esprit.floorlight.risk.domain.LimitRuleChecks;
import tn.esprit.floorlight.risk.domain.LimitSeverity;
import tn.esprit.floorlight.risk.domain.RiskLimitKind;

/** Contrat des limites de risque d'un portefeuille (RSK-03). Parts en texte décimal : « 0.40 » = 40 %. */
final class RiskLimitContracts {

    /** Une part de 0 à 1, 4 décimales au plus. */
    static final String SHARE_PATTERN = "^(0(\\.\\d{1,4})?|1(\\.0{1,4})?)$";

    private RiskLimitContracts() {}

    record RiskLimitRequest(
            @NotNull RiskLimitKind kind,

            @Schema(
                    description = "Instrument, classe d'actifs ou devise ; null : tous",
                    types = {"string", "null"})
            @Size(max = 20)
            String target,

            @Schema(description = "Part maximale de la valeur du portefeuille", example = "0.40")
            @NotNull
            @Pattern(regexp = SHARE_PATTERN, message = "une part de 0 à 1, 4 décimales au plus")
            String threshold,

            @NotNull LimitSeverity severity) {

        LimitRule rule() {
            return new LimitRule(kind, Optional.ofNullable(target), new BigDecimal(threshold), severity);
        }
    }

    record ReplaceRiskLimitsRequest(
            @NotNull @Size(max = LimitRuleChecks.MAX_RULES) List<@Valid RiskLimitRequest> rules) {}

    record RiskLimitResponse(
            RiskLimitKind kind,

            @Schema(
                    description = "null : la règle générale du type",
                    types = {"string", "null"})
            String target,

            @Schema(example = "0.4000") String threshold,
            LimitSeverity severity,

            @Schema(description = "Vrai : limite de la plateforme, faute de règle générale du portefeuille")
            boolean isPlatformDefault) {}

    record RiskLimitsResponse(@Schema(example = "USD") String referenceCurrency, List<RiskLimitResponse> rules) {

        static RiskLimitsResponse from(PortfolioLimits limits) {
            return new RiskLimitsResponse(
                    limits.referenceCurrency(),
                    limits.effective().stream()
                            .map(rule -> new RiskLimitResponse(
                                    rule.kind(),
                                    rule.target().orElse(null),
                                    rule.threshold().toPlainString(),
                                    rule.severity(),
                                    limits.isPlatformDefault(rule)))
                            .toList());
        }
    }
}

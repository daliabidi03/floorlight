package tn.esprit.floorlight.structuring.api;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import tn.esprit.floorlight.risk.ModelRisk.AllocationGroup;
import tn.esprit.floorlight.risk.ModelRisk.ModelRiskSummary;
import tn.esprit.floorlight.structuring.domain.DiversificationPolicy;
import tn.esprit.floorlight.structuring.domain.ModelPortfolio;
import tn.esprit.floorlight.structuring.domain.StructuringRules;

/** Contrat de la structuration (EXT-145, EXT-146). Parts en texte décimal : « 0.25 » = 25 %. */
final class StructuringContracts {

    /** Une part de 0 à 1, 4 décimales au plus. */
    static final String SHARE_PATTERN = "^(0(\\.\\d{1,4})?|1(\\.0{1,4})?)$";

    static final String CURRENCY_PATTERN = "^(EUR|USD|TND)$";

    private StructuringContracts() {}

    record ModelLineRequest(
            @NotBlank @Size(max = 20) String symbol,

            @Schema(example = "0.25")
            @NotNull
            @Pattern(regexp = SHARE_PATTERN, message = "une part de 0 à 1, 4 décimales au plus")
            String weight) {

        ModelPortfolio.Line line() {
            return new ModelPortfolio.Line(symbol.strip().toUpperCase(java.util.Locale.ROOT), new BigDecimal(weight));
        }
    }

    record CreateModelPortfolioRequest(
            @NotBlank @Size(max = 80) String name,
            @Size(max = 300) String description,

            @Schema(example = "USD") @NotNull @Pattern(regexp = CURRENCY_PATTERN)
            String referenceCurrency,

            @NotNull @Size(max = StructuringRules.MAX_LINES) List<@Valid @NotNull ModelLineRequest> lines) {}

    record ModelLineResponse(
            String symbol, @Schema(example = "0.2500") String weight) {}

    record ModelPortfolioResponse(
            UUID id,
            String name,
            String description,
            String referenceCurrency,
            List<ModelLineResponse> lines,
            boolean isPublished,

            @Schema(description = "Vrai : je l'ai construit")
            boolean isMine,

            Instant createdAt,

            @Schema(
                    types = {"string", "null"},
                    format = "date-time")
            Instant publishedAt) {

        static ModelPortfolioResponse from(ModelPortfolio model, UUID viewerId) {
            return new ModelPortfolioResponse(
                    model.id(),
                    model.name(),
                    model.description(),
                    model.referenceCurrency(),
                    model.lines().stream()
                            .map(line -> new ModelLineResponse(
                                    line.symbol(), line.weight().toPlainString()))
                            .toList(),
                    model.isPublished(),
                    model.ownerId().equals(viewerId),
                    model.createdAt(),
                    model.publishedAt().orElse(null));
        }
    }

    record ModelAllocationLineResponse(String key, String label, double weight) {}

    record ModelAllocationGroupResponse(
            @Schema(allowableValues = {"INSTRUMENT", "ASSET_CLASS", "SECTOR", "ZONE", "CURRENCY"})
            String dimension,

            List<ModelAllocationLineResponse> lines) {

        static ModelAllocationGroupResponse from(AllocationGroup group) {
            return new ModelAllocationGroupResponse(
                    group.dimension(),
                    group.lines().stream()
                            .map(line -> new ModelAllocationLineResponse(line.key(), line.label(), line.weight()))
                            .toList());
        }
    }

    record ModelRiskResponse(
            @Schema(allowableValues = {"COMPLETE", "NO_POSITION", "HISTORY_TOO_SHORT"})
            String status,

            @Schema(example = "100000") String nominal,
            int observations,
            @Schema(types = {"number", "null"}) Double annualizedVolatility,

            @Schema(
                    description = "VaR historique 95 % à 1 jour, en part du nominal",
                    types = {"number", "null"})
            Double historicalVarRatio,

            @Schema(types = {"number", "null"}) Double maxDrawdown,
            @Schema(types = {"number", "null"}) Double sharpeRatio,
            @Schema(types = {"number", "null"}) Double effectivePositions,
            @Schema(types = {"integer", "null"}) Integer diversificationScore,
            @Schema(types = {"number", "null"}) Double diversificationRatio,
            List<ModelAllocationGroupResponse> allocations,

            @Schema(description = "Vrai : une part de l'historique est simulée")
            boolean hasSyntheticHistory) {

        static ModelRiskResponse from(ModelRiskSummary summary, BigDecimal nominal) {
            return new ModelRiskResponse(
                    summary.status(),
                    nominal.toPlainString(),
                    summary.observations(),
                    summary.annualizedVolatility().orElse(null),
                    summary.historicalVarRatio().orElse(null),
                    summary.maxDrawdown().orElse(null),
                    summary.sharpeRatio().orElse(null),
                    summary.effectivePositions().orElse(null),
                    summary.diversificationScore().orElse(null),
                    summary.diversificationRatio().orElse(null),
                    summary.allocations().stream()
                            .map(ModelAllocationGroupResponse::from)
                            .toList(),
                    summary.hasSyntheticHistory());
        }
    }

    record PolicyRuleRequest(
            @Schema(
                    allowableValues = {
                        "MAX_POSITION_WEIGHT",
                        "MAX_ASSET_CLASS_WEIGHT",
                        "MAX_CURRENCY_WEIGHT",
                        "MAX_SECTOR_WEIGHT",
                        "MAX_ZONE_WEIGHT"
                    })
            @NotBlank
            String kind,

            @Schema(
                    description = "Instrument, classe, devise, secteur ou zone ; null : tous",
                    types = {"string", "null"})
            @Size(max = 40)
            String target,

            @Schema(example = "0.30")
            @NotNull
            @Pattern(regexp = SHARE_PATTERN, message = "une part de 0 à 1, 4 décimales au plus")
            String threshold,

            @Schema(allowableValues = {"WARN", "BLOCK"}) @NotBlank
            String severity) {

        DiversificationPolicy.Rule rule() {
            return new DiversificationPolicy.Rule(
                    kind,
                    Optional.ofNullable(target).map(String::strip).filter(text -> !text.isEmpty()),
                    new BigDecimal(threshold),
                    severity);
        }
    }

    record ProposePolicyRequest(
            @NotBlank @Size(max = 80) String name,
            @Size(max = 300) String description,

            @NotNull @Size(max = StructuringRules.MAX_POLICY_RULES)
            List<@Valid @NotNull PolicyRuleRequest> rules) {}

    record ReviewPolicyRequest(
            @Schema(description = "Vrai : validée ; faux : refusée")
            boolean isApproved,

            @Size(max = 300) String note) {}

    record AdoptPolicyRequest(@NotNull UUID portfolioId) {}

    record PolicyRuleResponse(
            String kind,
            @Schema(types = {"string", "null"}) String target,
            @Schema(example = "0.3000") String threshold,
            String severity) {}

    record PolicyResponse(
            UUID id,
            String name,
            String description,

            @Schema(allowableValues = {"PROPOSED", "APPROVED", "REJECTED"})
            String status,

            List<PolicyRuleResponse> rules,
            @Schema(types = {"string", "null"}) String reviewNote,
            @Schema(description = "Vrai : je l'ai proposée") boolean isMine,
            Instant createdAt) {

        static PolicyResponse from(DiversificationPolicy policy, UUID viewerId) {
            return new PolicyResponse(
                    policy.id(),
                    policy.name(),
                    policy.description(),
                    policy.status().name(),
                    policy.rules().stream()
                            .map(rule -> new PolicyRuleResponse(
                                    rule.kind(),
                                    rule.target().orElse(null),
                                    rule.threshold().toPlainString(),
                                    rule.severity()))
                            .toList(),
                    policy.reviewNote().orElse(null),
                    policy.authorId().equals(viewerId),
                    policy.createdAt());
        }
    }
}

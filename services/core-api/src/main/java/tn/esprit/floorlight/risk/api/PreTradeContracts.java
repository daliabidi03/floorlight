package tn.esprit.floorlight.risk.api;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Currency;
import java.util.List;
import java.util.UUID;
import tn.esprit.floorlight.risk.application.PreTradeCheck;
import tn.esprit.floorlight.risk.domain.LimitSeverity;
import tn.esprit.floorlight.risk.domain.LimitUsage;
import tn.esprit.floorlight.risk.domain.PreTradeAssessment;
import tn.esprit.floorlight.risk.domain.RiskLight;
import tn.esprit.floorlight.risk.domain.RiskLimitKind;
import tn.esprit.floorlight.risk.domain.VarChange;

/**
 * Contrat du feu de risque (RSK-01). Parts en texte décimal (« 0.350000 » = 35 %), montants en texte
 * décimal aux décimales de la devise (CLAUDE.md §9).
 */
final class PreTradeContracts {

    /** Une quantité ou un prix positif, 10 décimales au plus. */
    static final String POSITIVE_DECIMAL = "^\\d{1,14}(\\.\\d{1,10})?$";

    private PreTradeContracts() {}

    enum TradeSide {
        BUY,
        SELL
    }

    record PreTradeCheckRequest(
            @NotNull UUID portfolioId,
            @Schema(example = "AAPL") @NotBlank String symbol,
            @NotNull TradeSide side,

            @Schema(example = "10") @NotNull @Pattern(regexp = POSITIVE_DECIMAL)
            String quantity,

            @Schema(
                    description = "Cours limite d'un ordre à cours limité",
                    types = {"string", "null"})
            @Pattern(regexp = POSITIVE_DECIMAL)
            String limitPrice,

            @Schema(
                    description = "Seuil de déclenchement d'un ordre stop",
                    types = {"string", "null"})
            @Pattern(regexp = POSITIVE_DECIMAL)
            String stopPrice) {}

    record LimitUsageResponse(
            RiskLimitKind kind,

            @Schema(
                    description = "Instrument, classe ou devise mesurés ; null pour la VaR",
                    types = {"string", "null"})
            String subject,

            @Schema(description = "Limite, en part de la valeur", example = "0.4000")
            String threshold,

            LimitSeverity severity,

            @Schema(description = "Part avant l'ordre", example = "0.300000")
            String before,

            @Schema(description = "Part après l'ordre", example = "0.350000")
            String after,

            @Schema(description = "Après / limite : 1 = limite atteinte", example = "0.8750")
            String utilization,

            @Schema(description = "Vrai si cette limite bloque l'ordre")
            boolean isBlocking) {

        static LimitUsageResponse from(LimitUsage usage) {
            return new LimitUsageResponse(
                    usage.rule().kind(),
                    usage.subject().orElse(null),
                    usage.rule().threshold().toPlainString(),
                    usage.rule().severity(),
                    usage.before().toPlainString(),
                    usage.after().toPlainString(),
                    usage.utilizationAfter().toPlainString(),
                    usage.isBlocking());
        }
    }

    record PreTradeCheckResponse(
            @Schema(example = "USD") String referenceCurrency,

            @Schema(description = "De 0 à 100 : la limite la plus sollicitée après l'ordre")
            int score,

            @Schema(description = "Vert sous 60, orange de 60 à 99, rouge à 100 ou si l'ordre est bloqué")
            RiskLight light,

            boolean isBlocked,

            @Schema(description = "Trois raisons au plus, en langage simple ; la première bloque, s'il y a lieu")
            List<String> reasons,

            List<LimitUsageResponse> usages,

            @Schema(description = "Montant de l'ordre au prix donné, en devise du portefeuille", example = "2000.00")
            String tradeAmount,

            @Schema(description = "Part de la valeur sur les marchés, avant", example = "0.400000")
            String exposureBefore,

            @Schema(description = "Part de la valeur sur les marchés, après", example = "0.600000")
            String exposureAfter,

            @Schema(
                    description = "VaR 95 % à 1 jour en part de la valeur, avant",
                    types = {"string", "null"})
            String varBeforeRatio,

            @Schema(
                    description = "VaR 95 % à 1 jour en part de la valeur, après",
                    types = {"string", "null"})
            String varAfterRatio,

            @Schema(
                    description = "VaR avant, en devise du portefeuille",
                    types = {"string", "null"})
            String varBeforeAmount,

            @Schema(
                    description = "VaR après, en devise du portefeuille",
                    types = {"string", "null"})
            String varAfterAmount,

            @Schema(
                    description = "Ce qui manque pour un achat, en devise du portefeuille",
                    types = {"string", "null"})
            String cashShortfall,

            @Schema(
                    description = "Score de diversification avant l'ordre (F-RSK-12)",
                    types = {"integer", "null"})
            Integer diversificationBefore,

            @Schema(
                    description = "Score de diversification après l'ordre",
                    types = {"integer", "null"})
            Integer diversificationAfter) {

        static PreTradeCheckResponse from(PreTradeCheck check) {
            PreTradeAssessment assessment = check.assessment();
            String currency = assessment.before().referenceCurrency();
            int decimals = Currency.getInstance(currency).getDefaultFractionDigits();
            return new PreTradeCheckResponse(
                    currency,
                    assessment.score(),
                    assessment.light(),
                    assessment.isBlocked(),
                    assessment.reasons(),
                    assessment.usages().stream().map(LimitUsageResponse::from).toList(),
                    amount(assessment.trade().amount(), decimals),
                    assessment.before().investedShare().toPlainString(),
                    assessment.after().investedShare().toPlainString(),
                    assessment
                            .var()
                            .map(VarChange::beforeRatio)
                            .map(BigDecimal::toPlainString)
                            .orElse(null),
                    assessment
                            .var()
                            .map(VarChange::afterRatio)
                            .map(BigDecimal::toPlainString)
                            .orElse(null),
                    assessment
                            .var()
                            .map(change -> amount(change.beforeAmount(), decimals))
                            .orElse(null),
                    assessment
                            .var()
                            .map(change -> amount(change.afterAmount(), decimals))
                            .orElse(null),
                    assessment
                            .cashShortfall()
                            .map(missing -> amount(missing, decimals))
                            .orElse(null),
                    check.diversificationBefore().orElse(null),
                    check.diversificationAfter().orElse(null));
        }

        private static String amount(BigDecimal value, int decimals) {
            return value.setScale(decimals, RoundingMode.HALF_EVEN).toPlainString();
        }
    }
}

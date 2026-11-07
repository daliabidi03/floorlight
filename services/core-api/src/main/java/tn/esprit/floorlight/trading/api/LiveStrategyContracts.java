package tn.esprit.floorlight.trading.api;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import tn.esprit.floorlight.trading.application.LiveStrategyService.LiveGap;
import tn.esprit.floorlight.trading.application.LiveStrategyService.LiveView;
import tn.esprit.floorlight.trading.domain.LiveDecision;
import tn.esprit.floorlight.trading.domain.LiveStrategy;
import tn.esprit.floorlight.trading.domain.LiveStrategyStatus;

/** Les échanges des stratégies en direct (EXT-16). */
public final class LiveStrategyContracts {

    private LiveStrategyContracts() {}

    public record StartLiveStrategyRequest(
            @NotNull UUID backtestId,
            @NotBlank String strategyKey,
            @NotNull UUID portfolioId,

            @Schema(description = "Capital alloué, dans la devise de l'instrument", type = "string")
            @NotNull
            @DecimalMin(value = "1")
            BigDecimal allocatedCapital) {}

    public record LiveStrategyResponse(
            UUID id,
            UUID portfolioId,
            String symbol,
            String name,
            String currency,
            String allocatedCapital,
            LiveStrategyStatus status,
            Instant startedAt,
            @Schema(types = {"string", "null"}) Instant stoppedAt,

            @Schema(description = "Quantité détenue par la stratégie")
            String heldQuantity,

            @Schema(description = "Capital alloué encore disponible")
            String cash,

            int decisionCount) {

        static LiveStrategyResponse from(LiveView view) {
            LiveStrategy strategy = view.strategy();
            return new LiveStrategyResponse(
                    strategy.id(),
                    strategy.portfolioId(),
                    strategy.symbol(),
                    strategy.name(),
                    strategy.currency(),
                    strategy.allocatedCapital().toPlainString(),
                    strategy.status(),
                    strategy.startedAt(),
                    strategy.stoppedAt().orElse(null),
                    view.ledger().quantity().toPlainString(),
                    view.ledger().cash().toPlainString(),
                    view.decisions().size());
        }
    }

    public record LiveDecisionResponse(
            UUID id,

            @Schema(description = "La séance close sur laquelle la décision porte")
            LocalDate closeDay,

            String closePrice,
            @Schema(description = "BUY, SELL ou HOLD") String action,
            @Schema(description = "« Acheté parce que… »") String reason,
            @Schema(types = {"string", "null"}) UUID orderId,

            @Schema(
                    description = "Pourquoi l'ordre n'est pas parti, le cas échéant",
                    types = {"string", "null"})
            String refusal,

            Instant decidedAt) {

        static LiveDecisionResponse from(LiveDecision decision) {
            return new LiveDecisionResponse(
                    decision.id(),
                    decision.closeDay(),
                    decision.closePrice().toPlainString(),
                    decision.action(),
                    decision.reason(),
                    decision.orderId().orElse(null),
                    decision.refusal().orElse(null),
                    decision.decidedAt());
        }
    }

    public record LiveGapResponse(
            LocalDate lastDay,
            String liveValue,
            String backtestValue,
            double liveReturn,
            double backtestReturn,

            @Schema(description = "Marche réelle − backtest, en fraction (0,01 = 1 point)")
            double gap,

            int backtestTradeCount) {

        static LiveGapResponse from(LiveGap gap) {
            return new LiveGapResponse(
                    gap.backtest().lastDay(),
                    gap.liveValue().toPlainString(),
                    gap.backtest().finalValue().toPlainString(),
                    gap.liveReturn(),
                    gap.backtest().totalReturn(),
                    gap.points(),
                    gap.backtest().tradeCount());
        }
    }

    public record LiveStrategyDetailResponse(
            LiveStrategyResponse strategy,
            List<LiveDecisionResponse> decisions,

            @Schema(
                    description = "Vide tant qu'aucune séance n'est close depuis le début",
                    types = {"object", "null"})
            LiveGapResponse gap) {}
}

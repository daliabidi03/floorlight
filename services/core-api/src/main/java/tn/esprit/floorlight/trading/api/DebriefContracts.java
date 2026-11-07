package tn.esprit.floorlight.trading.api;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import tn.esprit.floorlight.trading.domain.HabitVerdict;
import tn.esprit.floorlight.trading.domain.OrderSource;
import tn.esprit.floorlight.trading.domain.PortfolioDebrief;
import tn.esprit.floorlight.trading.domain.PositionReview;
import tn.esprit.floorlight.trading.domain.TradingHabits;

/** Les réponses du coach de débriefing (EXT-03). */
public final class DebriefContracts {

    private DebriefContracts() {}

    public record PositionDebriefResponse(
            UUID positionId,
            String symbol,
            String quantity,

            @Schema(description = "Prix moyen d'entrée, dans la devise de cotation")
            String entryPrice,

            @Schema(description = "Prix moyen de sortie, dans la devise de cotation")
            String exitPrice,

            String currency,
            String referenceCurrency,

            @Schema(description = "P&L réalisé, frais compris, dans la devise du portefeuille")
            String realizedPnl,

            @Schema(description = "Frais payés, dans la devise du portefeuille")
            String fees,

            Instant openedAt,
            Instant closedAt,

            @Schema(description = "Ce qui a fermé la position")
            OrderSource exitSource,

            int executionCount,

            @Schema(description = "Un stop-loss ou un stop suiveur l'a couverte")
            boolean hasStopLoss) {

        static PositionDebriefResponse from(PositionReview review) {
            return new PositionDebriefResponse(
                    review.positionId(),
                    review.symbol(),
                    review.quantity().toPlainString(),
                    review.entryPrice().toPlainString(),
                    review.exitPrice().toPlainString(),
                    review.currency(),
                    review.referenceCurrency(),
                    review.realizedPnl().toPlainString(),
                    review.fees().toPlainString(),
                    review.openedAt(),
                    review.closedAt(),
                    review.exitSource(),
                    review.executionCount(),
                    review.hasStopLoss());
        }
    }

    public record OvertradingResponse(
            HabitVerdict verdict,

            @Schema(description = "Part des gains avant frais partie en frais ; aucune sans gain", nullable = true)
            Double feeShare,

            @Schema(description = "Le plus de positions fermées en 7 jours glissants")
            int busiestWeek) {}

    public record DispositionResponse(
            HabitVerdict verdict,

            @Schema(description = "Détention moyenne des positions gagnantes, en heures")
            double gainHours,

            @Schema(description = "Détention moyenne des positions perdantes, en heures")
            double lossHours,

            int gains,
            int losses) {}

    public record MissingStopLossResponse(
            HabitVerdict verdict,

            @Schema(description = "Part des positions qu'aucun stop-loss n'a couvertes")
            double unprotectedShare) {}

    public record TradingHabitsResponse(
            int reviewedPositions,
            OvertradingResponse overtrading,
            DispositionResponse disposition,
            MissingStopLossResponse missingStopLoss) {

        static TradingHabitsResponse from(TradingHabits habits) {
            return new TradingHabitsResponse(
                    habits.reviewedPositions(),
                    new OvertradingResponse(
                            habits.overtrading().verdict(),
                            habits.overtrading().feeShare().orElse(null),
                            habits.overtrading().busiestWeek()),
                    new DispositionResponse(
                            habits.disposition().verdict(),
                            habits.disposition().gainHours(),
                            habits.disposition().lossHours(),
                            habits.disposition().gains(),
                            habits.disposition().losses()),
                    new MissingStopLossResponse(
                            habits.missingStopLoss().verdict(),
                            habits.missingStopLoss().unprotectedShare()));
        }
    }

    public record PortfolioDebriefResponse(List<PositionDebriefResponse> positions, TradingHabitsResponse habits) {

        static PortfolioDebriefResponse from(PortfolioDebrief debrief) {
            return new PortfolioDebriefResponse(
                    debrief.positions().stream()
                            .map(PositionDebriefResponse::from)
                            .toList(),
                    TradingHabitsResponse.from(debrief.habits()));
        }
    }
}

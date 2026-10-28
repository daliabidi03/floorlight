package tn.esprit.floorlight.risk.api;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.Currency;
import java.util.List;
import java.util.UUID;
import java.util.function.Function;
import tn.esprit.floorlight.risk.application.PostTradeReviews;
import tn.esprit.floorlight.risk.domain.RiskSnapshot;
import tn.esprit.floorlight.risk.domain.RiskSnapshot.Change;

/**
 * Contrat de l'effet des dernières exécutions sur le risque (RSK-04). Montants en texte décimal,
 * arrondis aux décimales de la devise ; parts en texte décimal (« 0.400000 » = 40 %). Une valeur
 * vide (null) n'a pas pu être mesurée : historique trop court ou market-engine indisponible.
 */
final class PostTradeReviewContracts {

    private PostTradeReviewContracts() {}

    @Schema(description = "Un indicateur juste avant et juste après l'exécution")
    record DecimalChangeResponse(
            @Schema(
                    types = {"string", "null"},
                    example = "0.400000")
            String before,

            @Schema(
                    types = {"string", "null"},
                    example = "0.550000")
            String after) {

        static DecimalChangeResponse of(Change<BigDecimal> change, Function<BigDecimal, String> format) {
            return new DecimalChangeResponse(
                    change.before().map(format).orElse(null),
                    change.after().map(format).orElse(null));
        }
    }

    @Schema(description = "Le score de diversification (0 à 100) juste avant et juste après l'exécution")
    record ScoreChangeResponse(
            @Schema(types = {"integer", "null"}) Integer before,
            @Schema(types = {"integer", "null"}) Integer after) {

        static ScoreChangeResponse of(Change<Integer> change) {
            return new ScoreChangeResponse(
                    change.before().orElse(null), change.after().orElse(null));
        }
    }

    record RiskSnapshotResponse(
            UUID executionId,
            @Schema(example = "AAPL") String symbol,

            @Schema(
                    example = "BUY",
                    allowableValues = {"BUY", "SELL"})
            String side,

            @Schema(example = "10") String quantity,
            Instant executedAt,

            @Schema(description = "Valeur totale du portefeuille, en devise du portefeuille")
            DecimalChangeResponse value,

            @Schema(description = "Part de la valeur placée sur les marchés")
            DecimalChangeResponse exposure,

            @Schema(description = "Poids de l'instrument exécuté dans le portefeuille")
            DecimalChangeResponse weight,

            @Schema(description = "VaR historique 95 % à 1 jour, en part de la valeur")
            DecimalChangeResponse varRatio,

            @Schema(description = "VaR historique 95 % à 1 jour, en devise du portefeuille")
            DecimalChangeResponse varAmount,

            @Schema(description = "Volatilité annualisée du portefeuille")
            DecimalChangeResponse volatility,

            @Schema(description = "Score de diversification (F-RSK-12)")
            ScoreChangeResponse diversification) {

        static RiskSnapshotResponse from(RiskSnapshot snapshot, int decimals) {
            Function<BigDecimal, String> amount =
                    value -> value.setScale(decimals, RoundingMode.HALF_EVEN).toPlainString();
            return new RiskSnapshotResponse(
                    snapshot.executionId(),
                    snapshot.symbol(),
                    snapshot.side(),
                    snapshot.quantity().stripTrailingZeros().toPlainString(),
                    snapshot.executedAt(),
                    DecimalChangeResponse.of(snapshot.value(), amount),
                    DecimalChangeResponse.of(snapshot.exposure(), BigDecimal::toPlainString),
                    DecimalChangeResponse.of(snapshot.weight(), BigDecimal::toPlainString),
                    DecimalChangeResponse.of(snapshot.varRatio(), BigDecimal::toPlainString),
                    DecimalChangeResponse.of(snapshot.varAmount(), amount),
                    DecimalChangeResponse.of(snapshot.volatility(), BigDecimal::toPlainString),
                    ScoreChangeResponse.of(snapshot.diversification()));
        }
    }

    record RiskSnapshotsResponse(
            @Schema(example = "USD") String referenceCurrency,

            @Schema(description = "Les dernières exécutions depuis la réinitialisation, plus récentes d'abord")
            List<RiskSnapshotResponse> snapshots) {

        static RiskSnapshotsResponse from(PostTradeReviews reviews) {
            int decimals = Currency.getInstance(reviews.referenceCurrency()).getDefaultFractionDigits();
            return new RiskSnapshotsResponse(
                    reviews.referenceCurrency(),
                    reviews.reviews().stream()
                            .map(snapshot -> RiskSnapshotResponse.from(snapshot, decimals))
                            .toList());
        }
    }
}

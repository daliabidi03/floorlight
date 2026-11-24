package tn.esprit.floorlight.portfolio.api;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import tn.esprit.floorlight.market.LatestPrice;
import tn.esprit.floorlight.market.PriceMode;
import tn.esprit.floorlight.portfolio.ExecutionProvenance.PriceModes;
import tn.esprit.floorlight.portfolio.application.Allocation;
import tn.esprit.floorlight.portfolio.application.AllocationSlice;
import tn.esprit.floorlight.portfolio.application.PortfolioSummary;
import tn.esprit.floorlight.portfolio.application.PositionView;
import tn.esprit.floorlight.portfolio.application.SinceLastVisit;
import tn.esprit.floorlight.portfolio.domain.CloseReason;
import tn.esprit.floorlight.portfolio.domain.PortfolioKind;
import tn.esprit.floorlight.portfolio.domain.PortfolioTransaction;
import tn.esprit.floorlight.portfolio.domain.Position;
import tn.esprit.floorlight.portfolio.domain.ReferenceCurrency;
import tn.esprit.floorlight.portfolio.domain.TransactionKind;

/**
 * Contrats de l'API des portefeuilles. Montants en texte décimal (« 100000.00 »), jamais en
 * nombre à virgule flottante (CLAUDE.md §9).
 */
final class PortfolioContracts {

    /** Un montant positif, 3 décimales au plus (le millime du dinar) : « 100000 », « 2500.500 ». */
    static final String AMOUNT_PATTERN = "^\\d{1,10}(\\.\\d{1,3})?$";

    private PortfolioContracts() {}

    record OpenPortfolioRequest(
            @Schema(example = "Mon premier portefeuille") @NotBlank @Size(max = 60)
            String name,

            @Schema(description = "Devise des liquidités et de la valeur du portefeuille") @NotNull
            ReferenceCurrency referenceCurrency,

            @Schema(
                    description = "Capital de départ, de 100 à 1 000 000 000, arrondi aux décimales de la devise",
                    example = "100000")
            @NotNull
            @Pattern(regexp = AMOUNT_PATTERN, message = "un montant positif, 3 décimales au plus")
            String initialCapital) {}

    record RenamePortfolioRequest(@NotBlank @Size(max = 60) String name) {}

    record SinceLastVisitResponse(
            @Schema(
                    description = "Visite précédente ; vide à la toute première visite",
                    types = {"string", "null"},
                    format = "date-time")
            Instant previousVisitAt,

            @Schema(description = "Valeur totale d'aujourd'hui − celle de la visite précédente", example = "120.40")
            String valueChange,

            ReferenceCurrency referenceCurrency,

            @Schema(description = "Achats et ventes exécutés depuis la visite précédente", example = "3")
            long tradeCount) {

        static SinceLastVisitResponse from(SinceLastVisit change) {
            return new SinceLastVisitResponse(
                    change.previousVisitAt(),
                    change.valueChange().toPlainString(),
                    change.referenceCurrency(),
                    change.tradeCount());
        }
    }

    record PortfolioResponse(
            UUID id,
            String name,
            ReferenceCurrency referenceCurrency,
            @Schema(example = "100000.00") String initialCapital,

            @Schema(description = "Liquidités disponibles", example = "100000.00")
            String cash,

            @Schema(description = "Valeur des positions au cours du moment", example = "0.00")
            String investedValue,

            @Schema(description = "Liquidités + valeur investie", example = "100000.00")
            String totalValue,

            @Schema(description = "Valeur totale − capital initial", example = "0.00")
            String profitSinceStart,

            @Schema(
                    description = "Faux si un cours ou un taux manque : la valeur investie est alors estimée"
                            + " à la base de coût des positions concernées")
            boolean isValuationComplete,

            @Schema(description = "Nombre de positions ouvertes", example = "3")
            int openPositionCount,

            Instant createdAt,

            @Schema(
                    description = "Dernière réinitialisation, vide s'il n'y en a pas eu",
                    types = {"string", "null"},
                    format = "date-time")
            Instant resetAt,

            @Schema(description = "Personnel, ou dédié à un concours de l'Arène (jamais réinitialisé)")
            PortfolioKind kind,

            @Schema(
                    description = "Début de la fenêtre de trading d'un portefeuille de concours",
                    types = {"string", "null"},
                    format = "date-time")
            Instant tradingOpensAt,

            @Schema(
                    description = "Fin de la fenêtre de trading d'un portefeuille de concours",
                    types = {"string", "null"},
                    format = "date-time")
            Instant tradingClosesAt,

            @Schema(description = "Modes des prix de ses exécutions (ADR-107 D3)")
            ExecutionProvenanceResponse executionProvenance) {

        static PortfolioResponse from(PortfolioSummary summary, PriceModes provenance) {
            return new PortfolioResponse(
                    summary.id(),
                    summary.name(),
                    summary.referenceCurrency(),
                    summary.initialCapital().toPlainString(),
                    summary.cash().toPlainString(),
                    summary.investedValue().toPlainString(),
                    summary.totalValue().toPlainString(),
                    summary.profitSinceStart().toPlainString(),
                    summary.isValuationComplete(),
                    summary.openPositionCount(),
                    summary.createdAt(),
                    summary.resetAt(),
                    summary.kind(),
                    summary.tradingOpensAt(),
                    summary.tradingClosesAt(),
                    ExecutionProvenanceResponse.from(provenance));
        }
    }

    record ExecutionProvenanceResponse(
            @Schema(
                    description = "Modes des prix enregistrés de ses exécutions, dans l'ordre Réel différé,"
                            + " Rejeu historique, Simulé ; vide sans exécution enregistrée",
                    example = "[\"REAL_DELAYED\"]")
            List<PriceMode> modes,

            @Schema(
                    description =
                            "Exécutions dont la source du prix n'a pas été enregistrée (avant le" + " 18/11/2026)",
                    example = "0")
            long unrecordedCount,

            @Schema(description = "Vrai si ses exécutions mêlent plusieurs modes : provenance mixte")
            boolean isMixed) {

        /** Le réel d'abord : c'est le mode attendu d'un portefeuille. */
        private static final List<PriceMode> DISPLAY_ORDER =
                List.of(PriceMode.REAL_DELAYED, PriceMode.HISTORICAL_REPLAY, PriceMode.SIMULATED);

        static ExecutionProvenanceResponse from(PriceModes provenance) {
            return new ExecutionProvenanceResponse(
                    DISPLAY_ORDER.stream().filter(provenance.modes()::contains).toList(),
                    provenance.unrecordedCount(),
                    provenance.isMixed());
        }
    }

    record PortfolioTransactionResponse(
            UUID id,
            TransactionKind kind,

            @Schema(description = "Devise de référence du portefeuille, celle des montants")
            ReferenceCurrency currency,

            @Schema(description = "En devise de référence : positif = entrée de liquidités", example = "-1823.40")
            String amount,

            @Schema(description = "Liquidités après le mouvement")
            String cashAfter,

            @Schema(
                    description = "Instrument concerné, vide pour un mouvement de liquidités seul",
                    types = {"string", "null"})
            String symbol,

            @Schema(
                    description = "Quantité échangée, vide sans instrument",
                    types = {"string", "null"})
            String quantity,

            @Schema(
                    description = "Prix d'exécution, dans la devise de cotation",
                    types = {"string", "null"})
            String price,

            @Schema(
                    description = "Devise de cotation de l'instrument",
                    types = {"string", "null"})
            String priceCurrency,

            @Schema(
                    description = "Montant dans la devise de cotation, avant conversion",
                    types = {"string", "null"})
            String instrumentAmount,

            @Schema(
                    description = "1 unité de la devise de cotation = ce taux en devise du portefeuille",
                    types = {"string", "null"})
            String exchangeRate,

            @Schema(
                    description = "Paires utilisées pour le taux, vide pour une même devise",
                    types = {"string", "null"})
            String exchangePairs,

            @Schema(
                    description = "SIMULATED, HISTORICAL_REPLAY ou REAL_DELAYED",
                    types = {"string", "null"})
            String exchangeRateSource,

            @Schema(
                    types = {"string", "null"},
                    format = "date-time")
            Instant exchangeRateAt,

            String description,
            Instant occurredAt,

            @Schema(
                    description = "Résultat réalisé d'une vente, en devise de référence (F-TRD-09) ; vide"
                            + " pour les autres mouvements et les ventes inscrites avant le 13/11/2026",
                    types = {"string", "null"},
                    example = "42.17")
            String realizedPnl) {

        static PortfolioTransactionResponse from(PortfolioTransaction transaction) {
            return new PortfolioTransactionResponse(
                    transaction.id(),
                    transaction.kind(),
                    transaction.currency(),
                    transaction.amount().toPlainString(),
                    transaction.cashAfter().toPlainString(),
                    transaction.symbol(),
                    plain(transaction.quantity()),
                    plain(transaction.price()),
                    transaction.priceCurrency(),
                    plain(transaction.instrumentAmount()),
                    plain(transaction.exchangeRate()),
                    transaction.exchangePairs(),
                    transaction.exchangeRateSource(),
                    transaction.exchangeRateAt(),
                    transaction.description(),
                    transaction.occurredAt(),
                    transaction
                            .realizedPnl()
                            .map(pnl -> transaction.currency().round(pnl).toPlainString())
                            .orElse(null));
        }

        /** Quantités, prix, taux et montants en devise de cotation : sans les zéros de la base (« 1000 »). */
        private static String plain(BigDecimal value) {
            return value == null ? null : value.stripTrailingZeros().toPlainString();
        }
    }

    record PositionResponse(
            String symbol,

            @Schema(description = "EQUITY, BOND, COMMODITY ou FOREX")
            String assetClass,

            @Schema(description = "OPEN : ouverte ; CLOSED : revenue à zéro, ou retirée par la réinitialisation")
            PositionStatus status,

            @Schema(description = "Quantité signée : positive pour une position acheteuse", example = "10")
            String quantity,

            @Schema(description = "Prix moyen d'entrée, dans la devise de cotation, sans les frais", example = "110")
            String averagePrice,

            @Schema(description = "Devise de cotation de l'instrument", example = "USD")
            String currency,

            @Schema(description = "Ce qu'a coûté la quantité ouverte, frais compris, en devise du portefeuille")
            String costBasis,

            @Schema(
                    description = "Dernier cours reçu, devise de cotation ; vide sans cours",
                    types = {"string", "null"})
            String lastPrice,

            @Schema(
                    description = "Instant de ce cours sur sa place",
                    types = {"string", "null"},
                    format = "date-time")
            Instant lastPriceAt,

            @Schema(
                    description = "SIMULATED, HISTORICAL_REPLAY, REAL_DELAYED ou COMPUTED_FROM_CURVE (obligation"
                            + " calculée sur sa courbe officielle)",
                    types = {"string", "null"})
            String lastPriceSource,

            @Schema(
                    description = "Valeur au dernier cours, convertie ; vide sans cours ou sans taux",
                    types = {"string", "null"})
            String marketValue,

            @Schema(
                    description = "Valeur du moment − base de coût",
                    types = {"string", "null"})
            String unrealizedPnl,

            @Schema(
                    description = "P&L latent en part de la base de coût (0.0512 = +5,12 %)",
                    types = {"string", "null"})
            String unrealizedPnlRatio,

            @Schema(description = "Réalisé par les ventes, en devise du portefeuille")
            String realizedPnl,

            @Schema(description = "Quantité déjà sortie de la position (ventes)")
            String closedQuantity,

            @Schema(
                    description = "Prix moyen de sortie, devise de cotation ; vide sans vente",
                    types = {"string", "null"})
            String averageExitPrice,

            Instant openedAt,

            @Schema(
                    types = {"string", "null"},
                    format = "date-time")
            Instant closedAt,

            @Schema(
                    description = "TRADED : revenue à zéro par les ordres ; RESET : retirée par la réinitialisation",
                    types = {"string", "null"})
            CloseReason closeReason) {

        static PositionResponse from(PositionView view) {
            Position position = view.position();
            return new PositionResponse(
                    position.symbol(),
                    position.assetClass(),
                    position.isClosed() ? PositionStatus.CLOSED : PositionStatus.OPEN,
                    position.quantity().toPlainString(),
                    position.averagePrice().toPlainString(),
                    position.currency(),
                    position.costBasis().toPlainString(),
                    view.lastPrice().map(price -> plain(price.price())).orElse(null),
                    view.lastPrice().map(LatestPrice::quotedAt).orElse(null),
                    view.lastPrice().map(LatestPrice::source).orElse(null),
                    view.marketValue().map(BigDecimal::toPlainString).orElse(null),
                    view.unrealizedPnl().map(BigDecimal::toPlainString).orElse(null),
                    view.unrealizedPnlRatio().map(BigDecimal::toPlainString).orElse(null),
                    position.realizedPnl().toPlainString(),
                    plain(position.closedQuantity()),
                    position.averageExitPrice().map(BigDecimal::toPlainString).orElse(null),
                    position.openedAt(),
                    position.closedAt().orElse(null),
                    position.closeReason().orElse(null));
        }

        private static String plain(BigDecimal value) {
            return value.stripTrailingZeros().toPlainString();
        }
    }

    enum PositionStatus {
        OPEN,
        CLOSED
    }

    record AllocationSliceResponse(
            @Schema(
                    description = "Classe d'actifs (EQUITY…, CASH pour les liquidités) ou devise (USD…)",
                    example = "EQUITY")
            String key,

            @Schema(description = "Valeur du moment, en devise du portefeuille", example = "61500.00")
            String value,

            @Schema(description = "Part de la valeur totale (0.6059 = 60,59 %)", example = "0.6059")
            String share) {

        static AllocationSliceResponse from(AllocationSlice slice) {
            return new AllocationSliceResponse(
                    slice.key(), slice.value().toPlainString(), slice.share().toPlainString());
        }
    }

    record AllocationResponse(
            @Schema(description = "Valeur totale, en devise du portefeuille")
            String totalValue,

            @Schema(description = "Par classe d'actifs, liquidités comprises (CASH)")
            List<AllocationSliceResponse> byAssetClass,

            @Schema(
                    description =
                            "Par devise d'exposition (devise de base pour une paire) ; les liquidités comptent dans la devise du portefeuille")
            List<AllocationSliceResponse> byCurrency,

            @Schema(description = "Faux si un cours ou un taux manque : la position compte pour sa base de coût")
            boolean isValuationComplete) {

        static AllocationResponse from(Allocation allocation) {
            return new AllocationResponse(
                    allocation.totalValue().toPlainString(),
                    allocation.byAssetClass().stream()
                            .map(AllocationSliceResponse::from)
                            .toList(),
                    allocation.byCurrency().stream()
                            .map(AllocationSliceResponse::from)
                            .toList(),
                    allocation.isValuationComplete());
        }
    }
}

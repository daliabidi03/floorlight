package tn.esprit.floorlight.portfolio.api;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import tn.esprit.floorlight.portfolio.application.PortfolioSummary;
import tn.esprit.floorlight.portfolio.application.PositionView;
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
            Instant resetAt) {

        static PortfolioResponse from(PortfolioSummary summary) {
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
                    summary.resetAt());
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
            Instant occurredAt) {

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
                    transaction.occurredAt());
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

            @Schema(description = "Quantité signée : positive pour une position acheteuse", example = "10")
            String quantity,

            @Schema(description = "Prix moyen d'entrée, dans la devise de cotation, sans les frais", example = "110")
            String averagePrice,

            @Schema(description = "Devise de cotation de l'instrument", example = "USD")
            String currency,

            @Schema(description = "Ce qu'a coûté la quantité ouverte, frais compris, en devise du portefeuille")
            String costBasis,

            @Schema(
                    description = "Valeur au dernier cours, convertie ; vide sans cours ou sans taux",
                    types = {"string", "null"})
            String marketValue,

            @Schema(
                    description = "Valeur du moment − base de coût",
                    types = {"string", "null"})
            String unrealizedPnl,

            @Schema(description = "Déjà réalisé par les ventes partielles, en devise du portefeuille")
            String realizedPnl,

            Instant openedAt) {

        static PositionResponse from(PositionView view) {
            Position position = view.position();
            return new PositionResponse(
                    position.symbol(),
                    position.assetClass(),
                    position.quantity().toPlainString(),
                    position.averagePrice().toPlainString(),
                    position.currency(),
                    position.costBasis().toPlainString(),
                    view.marketValue().map(BigDecimal::toPlainString).orElse(null),
                    view.unrealizedPnl().map(BigDecimal::toPlainString).orElse(null),
                    position.realizedPnl().toPlainString(),
                    position.openedAt());
        }
    }
}

package tn.esprit.floorlight.market.api;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import tn.esprit.floorlight.market.domain.Quote;
import tn.esprit.floorlight.market.domain.QuoteSource;

/**
 * Dernière cotation d'un instrument. Montants exacts en texte décimal (« 91.18 »), jamais en
 * nombre à virgule flottante (CLAUDE.md §9). Même forme que les messages WebSocket
 * {@code /topic/quotes/<SYMBOLE>}.
 */
public record QuoteResponse(
        @Schema(example = "KO") String symbol,

        @Schema(description = "Dernier prix", example = "91.18")
        String price,

        @Schema(description = "Clôture de la séance précédente", example = "90.95")
        String previousClose,

        @Schema(description = "Premier prix de la séance", example = "91.00")
        String open,

        @Schema(description = "Plus haut de la séance", example = "91.40")
        String high,

        @Schema(description = "Plus bas de la séance", example = "90.80")
        String low,

        @Schema(description = "Variation depuis la clôture précédente", example = "0.23")
        String change,

        @Schema(description = "Variation relative (0.002529 = +0,25 %)", example = "0.002529")
        String changeRatio,

        @Schema(description = "Volume échangé pendant la séance (0 : non disponible)")
        long volume,

        @Schema(description = "Numéro de la cotation, croissant pour un même instrument")
        long sequence,

        @Schema(description = "Heure de génération du prix (UTC), qui ordonne les cotations")
        Instant generatedAt,

        @Schema(
                description = "Instant du prix sur sa place (UTC) : l'instant rejoué en Rejeu historique, "
                        + "l'heure de la cotation chez le fournisseur en Réel différé, l'heure de "
                        + "génération sinon")
        Instant quotedAt,

        @Schema(description = "Origine du prix, pour le badge de données")
        QuoteSource source,

        @Schema(
                types = {"string", "null"},
                format = "date-time",
                description = "Le fournisseur ne répond plus depuis cet instant : le prix est son dernier vrai "
                        + "cours, gardé tel quel (« fil interrompu ») ; vide quand le fil répond")
        Instant feedInterruptedSince) {

    static QuoteResponse of(Quote quote) {
        return new QuoteResponse(
                quote.symbol(),
                quote.price().toPlainString(),
                quote.previousClose().toPlainString(),
                quote.open().toPlainString(),
                quote.high().toPlainString(),
                quote.low().toPlainString(),
                quote.change().toPlainString(),
                quote.changeRatio().toPlainString(),
                quote.volume(),
                quote.sequence(),
                quote.generatedAt(),
                quote.quotedAt(),
                quote.source(),
                quote.feedInterruptedSince());
    }
}

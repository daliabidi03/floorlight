package tn.esprit.floorlight.market.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.market.application.QuoteQueries;
import tn.esprit.floorlight.market.domain.Quote;

/**
 * Dernières cotations (UI-06) : la photo de départ de l'écran Marchés et du bandeau des cotations,
 * ensuite tenue à jour par WebSocket ({@code /topic/quotes/<SYMBOLE>}).
 */
@RestController
@RequestMapping("/api/v1/quotes")
@Tag(name = "Cotations")
@SecurityRequirement(name = "bearerAuth")
public class QuoteController {

    /** Même format que le catalogue de market-engine (ADR-007 D1). */
    static final String SYMBOL_PATTERN = "^[A-Z0-9][A-Z0-9-]{0,19}$";
    /** Une page de la liste des marchés, ou les positions d'un portefeuille : jamais plus. */
    static final int MAX_SYMBOLS = 200;

    static final int MAX_MOVERS = 50;

    private final QuoteQueries quotes;

    public QuoteController(QuoteQueries quotes) {
        this.quotes = quotes;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('market:read')")
    @Operation(
            operationId = "listQuotes",
            summary = "Dernière cotation de chaque instrument, ou des seuls instruments demandés")
    public List<QuoteResponse> listQuotes(
            @Parameter(description = "Symboles demandés (200 au plus) ; aucun : tout le catalogue")
                    @RequestParam(name = "symbol", required = false)
                    @Size(max = MAX_SYMBOLS)
                    List<@Pattern(regexp = SYMBOL_PATTERN) String> symbols) {
        List<Quote> found = symbols == null || symbols.isEmpty() ? quotes.latestQuotes() : quotes.latestQuotes(symbols);
        return found.stream().map(QuoteResponse::of).toList();
    }

    @GetMapping("/movers")
    @PreAuthorize("hasAuthority('market:read')")
    @Operation(
            operationId = "listStrongestMoves",
            summary = "Plus fortes variations du jour, à la hausse comme à la baisse")
    public List<QuoteResponse> listStrongestMoves(
            @RequestParam(defaultValue = "5") @Min(1) @Max(MAX_MOVERS) int count) {
        return quotes.strongestMoves(count).stream().map(QuoteResponse::of).toList();
    }

    @GetMapping("/{symbol}")
    @PreAuthorize("hasAuthority('market:read')")
    @Operation(operationId = "getQuote", summary = "Dernière cotation d'un instrument")
    public QuoteResponse getQuote(@PathVariable @Pattern(regexp = SYMBOL_PATTERN) String symbol) {
        return QuoteResponse.of(quotes.latestQuote(symbol));
    }
}

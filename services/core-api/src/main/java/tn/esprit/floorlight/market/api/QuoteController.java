package tn.esprit.floorlight.market.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Pattern;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.market.application.QuoteQueries;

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

    private final QuoteQueries quotes;

    public QuoteController(QuoteQueries quotes) {
        this.quotes = quotes;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('market:read')")
    @Operation(operationId = "listQuotes", summary = "Dernière cotation de chaque instrument")
    public List<QuoteResponse> listQuotes() {
        return quotes.latestQuotes().stream().map(QuoteResponse::of).toList();
    }

    @GetMapping("/{symbol}")
    @PreAuthorize("hasAuthority('market:read')")
    @Operation(operationId = "getQuote", summary = "Dernière cotation d'un instrument")
    public QuoteResponse getQuote(@PathVariable @Pattern(regexp = SYMBOL_PATTERN) String symbol) {
        return QuoteResponse.of(quotes.latestQuote(symbol));
    }
}

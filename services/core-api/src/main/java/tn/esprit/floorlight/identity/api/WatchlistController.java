package tn.esprit.floorlight.identity.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Pattern;
import java.time.Instant;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.identity.application.WatchlistService;
import tn.esprit.floorlight.identity.application.WatchlistService.WatchedInstrument;
import tn.esprit.floorlight.identity.domain.Watchlists;

/**
 * Ma liste de suivi (EXT-42, ADR-048 D1) : les instruments que je suis, au tableau de bord. Les
 * cotations se lisent à part (`/api/v1/quotes`), en direct.
 */
@RestController
@RequestMapping("/api/v1/me/watchlist")
@Tag(name = "Profil")
@SecurityRequirement(name = "bearerAuth")
public class WatchlistController {

    private static final String SYMBOL_PATTERN = "^[A-Z0-9][A-Z0-9-]{0,19}$";

    private final WatchlistService watchlist;

    public WatchlistController(WatchlistService watchlist) {
        this.watchlist = watchlist;
    }

    record WatchedInstrumentResponse(
            @Schema(example = "KO") String symbol,

            @Schema(
                    description = "Nom au catalogue ; null si l'instrument l'a quitté",
                    types = {"string", "null"})
            String name,

            @Schema(
                    description = "Classe d'actifs ; null si l'instrument a quitté le catalogue",
                    types = {"string", "null"})
            String assetClass,

            @Schema(
                    description = "Devise de cotation ; null si l'instrument a quitté le catalogue",
                    types = {"string", "null"})
            String currency,

            Instant addedAt) {

        static WatchedInstrumentResponse from(WatchedInstrument watched) {
            return new WatchedInstrumentResponse(
                    watched.symbol(),
                    watched.instrument().map(terms -> terms.name()).orElse(null),
                    watched.instrument().map(terms -> terms.assetClass()).orElse(null),
                    watched.instrument().map(terms -> terms.currency()).orElse(null),
                    watched.addedAt());
        }
    }

    record WatchlistResponse(
            @Schema(description = "Du plus ancien au plus récent")
            List<WatchedInstrumentResponse> items,

            @Schema(description = "Nombre d'instruments suivis au plus", example = "50")
            int limit) {

        static WatchlistResponse of(List<WatchedInstrument> items) {
            return new WatchlistResponse(
                    items.stream().map(WatchedInstrumentResponse::from).toList(), Watchlists.MAX_ITEMS);
        }
    }

    @GetMapping
    @PreAuthorize("hasAuthority('market:read')")
    @Operation(operationId = "getMyWatchlist", summary = "Ma liste de suivi")
    public WatchlistResponse read(@AuthenticationPrincipal Jwt jwt) {
        return WatchlistResponse.of(watchlist.watchlistOf(CurrentUser.idOf(jwt)));
    }

    @PutMapping("/{symbol}")
    @PreAuthorize("hasAuthority('market:read')")
    @Operation(operationId = "watchInstrument", summary = "Suivre un instrument (sans effet s'il est déjà suivi)")
    public WatchlistResponse watch(
            @AuthenticationPrincipal Jwt jwt, @PathVariable @Pattern(regexp = SYMBOL_PATTERN) String symbol) {
        return WatchlistResponse.of(watchlist.add(CurrentUser.idOf(jwt), symbol));
    }

    @DeleteMapping("/{symbol}")
    @PreAuthorize("hasAuthority('market:read')")
    @Operation(operationId = "unwatchInstrument", summary = "Ne plus suivre un instrument")
    public WatchlistResponse unwatch(
            @AuthenticationPrincipal Jwt jwt, @PathVariable @Pattern(regexp = SYMBOL_PATTERN) String symbol) {
        return WatchlistResponse.of(watchlist.remove(CurrentUser.idOf(jwt), symbol));
    }
}

package tn.esprit.floorlight.identity.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Clock;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.identity.api.AccountContracts.AccountResponse;
import tn.esprit.floorlight.identity.api.AccountContracts.PreferencesPayload;
import tn.esprit.floorlight.identity.api.AvatarController.AvatarResponse;
import tn.esprit.floorlight.identity.api.WatchlistController.WatchlistResponse;
import tn.esprit.floorlight.identity.application.AvatarService;
import tn.esprit.floorlight.identity.application.ProfileService;
import tn.esprit.floorlight.identity.application.WatchlistService;

/**
 * Ce que l'application lit à son ouverture, en une requête (NFR-01, ADR-094) : mon compte, mes
 * préférences, ma photo et ma liste de suivi. Chaque partie reste lisible seule, à son adresse
 * habituelle ; le navigateur range celle-ci dans le cache de chacune.
 */
@RestController
@RequestMapping("/api/v1/me/startup")
@Tag(name = "Profil")
@SecurityRequirement(name = "bearerAuth")
public class StartupController {

    /** La liste de suivi se lit avec la permission de lire le marché (WatchlistController). */
    private static final String MARKET_READ_PERMISSION = "market:read";

    private final ProfileService profileService;
    private final AvatarService avatars;
    private final WatchlistService watchlist;
    private final Clock clock;

    StartupController(ProfileService profileService, AvatarService avatars, WatchlistService watchlist, Clock clock) {
        this.profileService = profileService;
        this.avatars = avatars;
        this.watchlist = watchlist;
        this.clock = clock;
    }

    @Schema(description = "Ce que l'application lit à son ouverture")
    record StartupResponse(
            AccountResponse profile,

            PreferencesPayload preferences,

            @Schema(
                    types = {"object", "null"},
                    description = "Ma photo ; null : les initiales")
            AvatarResponse avatar,

            @Schema(
                    types = {"object", "null"},
                    description = "Ma liste de suivi ; null sans la permission de lire le marché")
            WatchlistResponse watchlist) {}

    @GetMapping
    @Operation(
            operationId = "getMyStartup",
            summary = "Ouverture de l'application : compte, préférences, photo et liste de suivi en une lecture")
    public StartupResponse getMyStartup(@AuthenticationPrincipal Jwt jwt) {
        UUID userId = CurrentUser.idOf(jwt);
        return new StartupResponse(
                AccountResponse.from(profileService.profile(userId), clock.instant()),
                PreferencesPayload.from(profileService.preferences(userId)),
                avatars.of(userId).map(AvatarResponse::of).orElse(null),
                canReadMarket(jwt) ? WatchlistResponse.of(watchlist.watchlistOf(userId)) : null);
    }

    private static boolean canReadMarket(Jwt jwt) {
        List<String> permissions = jwt.getClaimAsStringList("permissions");
        return permissions != null && permissions.contains(MARKET_READ_PERMISSION);
    }
}

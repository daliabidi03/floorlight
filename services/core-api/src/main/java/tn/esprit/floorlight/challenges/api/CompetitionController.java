package tn.esprit.floorlight.challenges.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.time.Clock;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.challenges.api.CompetitionContracts.CompetitionAnnouncementRequest;
import tn.esprit.floorlight.challenges.api.CompetitionContracts.CompetitionRequest;
import tn.esprit.floorlight.challenges.api.CompetitionContracts.CompetitionResponse;
import tn.esprit.floorlight.challenges.api.CompetitionContracts.JoinByCodeRequest;
import tn.esprit.floorlight.challenges.api.CompetitionContracts.LeaderboardResponse;
import tn.esprit.floorlight.challenges.api.CompetitionContracts.PrivateCompetitionRequest;
import tn.esprit.floorlight.challenges.application.ArenaUser;
import tn.esprit.floorlight.challenges.application.CompetitionService;
import tn.esprit.floorlight.challenges.application.PrivateCompetitionService;

/**
 * Concours de l'Arène (FOR-06, ADR-026) : les lire et s'y inscrire (`arena:compete`), lire le
 * classement ajusté au risque ; les écrire, modifier et archiver (`competition:manage`).
 */
@RestController
@RequestMapping("/api/v1/competitions")
@Tag(name = "Arène")
public class CompetitionController {

    private static final String MANAGE = "competition:manage";

    private final CompetitionService competitions;
    private final PrivateCompetitionService privateCompetitions;
    private final Clock clock;

    public CompetitionController(
            CompetitionService competitions, PrivateCompetitionService privateCompetitions, Clock clock) {
        this.competitions = competitions;
        this.privateCompetitions = privateCompetitions;
        this.clock = clock;
    }

    @GetMapping
    @PreAuthorize("hasAnyAuthority('arena:compete', 'competition:manage')")
    @Operation(operationId = "listCompetitions", summary = "Les concours, avec mon inscription")
    public List<CompetitionResponse> list(@AuthenticationPrincipal Jwt jwt, Authentication authentication) {
        return competitions.list(userOf(jwt), canManage(authentication)).stream()
                .map(view -> CompetitionResponse.of(view, clock.instant()))
                .toList();
    }

    @GetMapping("/{competitionId}")
    @PreAuthorize("hasAnyAuthority('arena:compete', 'competition:manage')")
    @Operation(operationId = "getCompetition", summary = "Un concours : dates, règles, inscrits, mon inscription")
    public CompetitionResponse get(
            @PathVariable UUID competitionId, @AuthenticationPrincipal Jwt jwt, Authentication authentication) {
        return CompetitionResponse.of(
                competitions.get(userOf(jwt), competitionId, canManage(authentication)), clock.instant());
    }

    @GetMapping("/{competitionId}/leaderboard")
    @PreAuthorize("hasAnyAuthority('arena:compete', 'competition:manage')")
    @Operation(
            operationId = "getCompetitionLeaderboard",
            summary = "Le classement ajusté au risque : en direct, puis figé à la fin")
    public LeaderboardResponse leaderboard(
            @PathVariable UUID competitionId, @AuthenticationPrincipal Jwt jwt, Authentication authentication) {
        return LeaderboardResponse.of(
                competitions.leaderboard(userOf(jwt), competitionId, canManage(authentication)), clock.instant());
    }

    @PostMapping("/{competitionId}/entries")
    @ResponseStatus(HttpStatus.CREATED)
    // Concourir, c'est trader le portefeuille dédié : il faut aussi pouvoir passer des ordres (ADR-026 D3)
    @PreAuthorize("hasAuthority('arena:compete') and hasAuthority('order:place')")
    @Operation(
            operationId = "joinCompetition",
            summary = "S'inscrire : un portefeuille dédié s'ouvre, tradé seulement pendant le concours")
    public CompetitionResponse join(@PathVariable UUID competitionId, @AuthenticationPrincipal Jwt jwt) {
        return CompetitionResponse.of(competitions.join(userOf(jwt), competitionId), clock.instant());
    }

    @PostMapping("/private")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('arena:compete') and hasAuthority('order:place')")
    @Operation(
            operationId = "openPrivateCompetition",
            summary = "Ouvrir un concours privé entre amis : il commence tout de suite, avec un code à partager")
    public CompetitionResponse openPrivate(
            @Valid @RequestBody PrivateCompetitionRequest request, @AuthenticationPrincipal Jwt jwt) {
        return CompetitionResponse.of(
                privateCompetitions.open(
                        userOf(jwt),
                        request.title(),
                        request.days(),
                        new BigDecimal(request.initialCapital()),
                        request.referenceCurrency()),
                clock.instant());
    }

    @PostMapping("/private/entries")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('arena:compete') and hasAuthority('order:place')")
    @Operation(operationId = "joinPrivateCompetition", summary = "S'inscrire à un concours privé avec son code")
    public CompetitionResponse joinPrivate(
            @Valid @RequestBody JoinByCodeRequest request, @AuthenticationPrincipal Jwt jwt) {
        return CompetitionResponse.of(privateCompetitions.joinWith(userOf(jwt), request.code()), clock.instant());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('competition:manage')")
    @Operation(operationId = "createCompetition", summary = "Écrire un concours")
    public CompetitionResponse create(
            @Valid @RequestBody CompetitionRequest request, @AuthenticationPrincipal Jwt jwt) {
        return CompetitionResponse.of(competitions.create(userOf(jwt), request.toDraft()), clock.instant());
    }

    @PutMapping("/{competitionId}")
    @PreAuthorize("hasAuthority('competition:manage')")
    @Operation(operationId = "updateCompetition", summary = "Modifier un concours qui n'a pas commencé")
    public CompetitionResponse update(
            @PathVariable UUID competitionId,
            @Valid @RequestBody CompetitionRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return CompetitionResponse.of(
                competitions.update(userOf(jwt), competitionId, request.toDraft()), clock.instant());
    }

    @PostMapping("/{competitionId}/archive")
    @PreAuthorize("hasAuthority('competition:manage')")
    @Operation(
            operationId = "archiveCompetition",
            summary = "Archiver un concours : les élèves ne le voient plus, classements gardés")
    public CompetitionResponse archive(@PathVariable UUID competitionId, @AuthenticationPrincipal Jwt jwt) {
        return CompetitionResponse.of(competitions.archive(userOf(jwt), competitionId), clock.instant());
    }

    @PostMapping("/{competitionId}/publication")
    @PreAuthorize("hasAuthority('competition:manage')")
    @Operation(
            operationId = "publishCompetition",
            summary = "Publier un concours en brouillon : les élèves le voient et s'y inscrivent (EXT-156)")
    public CompetitionResponse publish(@PathVariable UUID competitionId, @AuthenticationPrincipal Jwt jwt) {
        return CompetitionResponse.of(competitions.publish(userOf(jwt), competitionId), clock.instant());
    }

    @PostMapping("/{competitionId}/announcements")
    @PreAuthorize("hasAuthority('competition:manage')")
    @Operation(
            operationId = "announceToCompetition",
            summary = "Écrire une annonce sur un concours publié, lue sur sa page (EXT-156)")
    public CompetitionResponse announce(
            @PathVariable UUID competitionId,
            @Valid @RequestBody CompetitionAnnouncementRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return CompetitionResponse.of(
                competitions.announce(userOf(jwt), competitionId, request.message()), clock.instant());
    }

    private static ArenaUser userOf(Jwt jwt) {
        List<String> roles = jwt.getClaimAsStringList("roles");
        return new ArenaUser(UUID.fromString(jwt.getSubject()), roles == null ? Set.of() : Set.copyOf(roles));
    }

    private static boolean canManage(Authentication authentication) {
        return authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(MANAGE::equals);
    }
}

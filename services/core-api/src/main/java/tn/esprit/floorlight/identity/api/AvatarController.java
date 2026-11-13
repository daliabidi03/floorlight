package tn.esprit.floorlight.identity.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import tn.esprit.floorlight.identity.application.AvatarService;
import tn.esprit.floorlight.identity.domain.Avatar;
import tn.esprit.floorlight.identity.domain.AvatarGallery;

/**
 * Ma photo de profil (EXT-102) : la voir, téléverser une image, choisir un avatar de la galerie, la
 * retirer. L'image n'est lue que par son titulaire, jamais depuis un dossier public.
 */
@RestController
@RequestMapping("/api/v1/me/avatar")
@Tag(name = "Profil")
public class AvatarController {

    /** Gardée une heure par le navigateur, le temps d'une visite ; une nouvelle photo change l'adresse lue. */
    private static final Duration IMAGE_CACHE = Duration.ofHours(1);

    private final AvatarService avatars;

    AvatarController(AvatarService avatars) {
        this.avatars = avatars;
    }

    @Schema(description = "La photo de profil ; nulle : les initiales")
    public record AvatarResponse(
            @Schema(examples = "UPLOAD", description = "UPLOAD (image téléversée) ou GALLERY")
            String kind,

            @Schema(
                    types = {"string", "null"},
                    description = "La clé de l'avatar choisi dans la galerie")
            String galleryKey,

            Instant updatedAt) {

        static AvatarResponse of(Avatar avatar) {
            return new AvatarResponse(avatar.kind().name(), avatar.galleryKey(), avatar.updatedAt());
        }
    }

    public record GalleryChoiceRequest(
            @NotBlank @Size(max = 40) String key) {}

    @Schema(description = "Les avatars de la galerie, dans l'ordre")
    public record GalleryResponse(List<String> keys) {}

    @GetMapping
    @Operation(
            operationId = "getMyAvatar",
            summary = "Ma photo de profil (204 : les initiales)",
            responses = {
                @ApiResponse(responseCode = "200", description = "La photo ou l'avatar choisi"),
                @ApiResponse(responseCode = "204", description = "Aucune photo : les initiales", content = @Content)
            })
    public ResponseEntity<AvatarResponse> get(@AuthenticationPrincipal Jwt jwt) {
        return avatars.of(CurrentUser.idOf(jwt))
                .map(avatar -> ResponseEntity.ok(AvatarResponse.of(avatar)))
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @GetMapping(value = "/image", produces = MediaType.IMAGE_PNG_VALUE)
    @Operation(operationId = "getMyAvatarImage", summary = "L'image téléversée, en PNG de 256 px")
    public ResponseEntity<byte[]> image(@AuthenticationPrincipal Jwt jwt) {
        return avatars.of(CurrentUser.idOf(jwt))
                .filter(avatar -> avatar.image() != null)
                .map(avatar -> ResponseEntity.ok()
                        .contentType(MediaType.IMAGE_PNG)
                        .cacheControl(CacheControl.maxAge(IMAGE_CACHE).cachePrivate())
                        .body(avatar.image()))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PutMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(
            operationId = "uploadMyAvatar",
            summary = "Téléverser une photo : JPEG ou PNG, 2 Mo et 4 096 px au plus ; recadrée, réduite, sans EXIF")
    public AvatarResponse upload(@AuthenticationPrincipal Jwt jwt, @RequestPart("image") MultipartFile image)
            throws IOException {
        return AvatarResponse.of(avatars.upload(CurrentUser.idOf(jwt), image.getBytes()));
    }

    @PutMapping("/gallery")
    @Operation(operationId = "chooseMyAvatar", summary = "Choisir un avatar de la galerie")
    public AvatarResponse choose(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody GalleryChoiceRequest request) {
        return AvatarResponse.of(avatars.choose(CurrentUser.idOf(jwt), request.key()));
    }

    @GetMapping("/gallery")
    @Operation(operationId = "listAvatarGallery", summary = "Les avatars de la galerie")
    public GalleryResponse gallery() {
        return new GalleryResponse(AvatarGallery.KEYS);
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(operationId = "removeMyAvatar", summary = "Retirer la photo : les initiales reviennent")
    public void remove(@AuthenticationPrincipal Jwt jwt) {
        avatars.remove(CurrentUser.idOf(jwt));
    }
}

package tn.esprit.floorlight.identity.api;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.UUID;
import tn.esprit.floorlight.identity.application.SocialLoginService;
import tn.esprit.floorlight.identity.domain.ExternalIdentityLink;
import tn.esprit.floorlight.identity.domain.OidcProvider;

/** Les échanges de la connexion sociale (EXT-50 à EXT-52). */
public final class SocialLoginContracts {

    private SocialLoginContracts() {}

    private static final int MAX_TOKEN_LENGTH = 128;

    @Schema(description = "Un bouton de connexion ; non activé tant que ses clés manquent dans l'environnement")
    public record OidcProviderResponse(
            @Schema(examples = "google") String code,
            String label,

            @Schema(description = "Faux : le bouton dit « Ce fournisseur n'est pas encore activé »")
            boolean isEnabled) {

        static OidcProviderResponse of(SocialLoginService.ProviderChoice choice) {
            OidcProvider provider = choice.provider();
            return new OidcProviderResponse(provider.code(), provider.label(), choice.isEnabled());
        }
    }

    public record SocialEmailRequest(
            @NotBlank @Size(max = MAX_TOKEN_LENGTH) String request,

            @NotBlank @jakarta.validation.constraints.Email @Size(max = 254)
            String email) {}

    @Schema(description = "Ce qui suit l'adresse saisie : un lien de confirmation est parti")
    public record SocialEmailResponse(
            @Schema(examples = "account-pending", description = "account-pending, link-pending, ticket ou failed")
            String outcome,

            @Schema(
                    types = {"string", "null"},
                    description = "« j***@exemple.test » : l'adresse du compte qui reçoit le lien")
            String emailHint,

            @Schema(
                    types = {"string", "null"},
                    description = "Le ticket qui achève la connexion, si l'identité était déjà reliée")
            String ticket) {

        static SocialEmailResponse of(SocialLoginService.Returned returned) {
            return switch (returned) {
                case SocialLoginService.Returned.AccountPending pending ->
                    new SocialEmailResponse("account-pending", null, null);
                case SocialLoginService.Returned.LinkPending pending ->
                    new SocialEmailResponse("link-pending", pending.emailHint(), null);
                case SocialLoginService.Returned.Ticket ticket ->
                    new SocialEmailResponse("ticket", null, ticket.value());
                default -> new SocialEmailResponse("failed", null, null);
            };
        }
    }

    @Schema(description = "L'adresse où envoyer le navigateur chez le fournisseur")
    public record OidcStartResponse(String authorizationUrl) {}

    public record TicketRequest(
            @NotBlank @Size(max = MAX_TOKEN_LENGTH) String ticket) {}

    public record LinkConfirmationRequest(
            @NotBlank @Size(max = MAX_TOKEN_LENGTH) String token) {}

    @Schema(description = "Un compte relié ; « en attente » tant que le lien reçu par e-mail n'est pas ouvert")
    public record ExternalIdentityResponse(
            UUID id,
            @Schema(examples = "google") String provider,
            String providerLabel,
            @Schema(description = "« j***@exemple.test »") String emailHint,
            @Schema(examples = "ACTIVE") String status,
            Instant createdAt,

            @Schema(
                    types = {"string", "null"},
                    format = "date-time")
            Instant confirmedAt) {

        static ExternalIdentityResponse of(ExternalIdentityLink link) {
            return new ExternalIdentityResponse(
                    link.id(),
                    link.provider().code(),
                    link.provider().label(),
                    link.emailHint(),
                    link.status().name(),
                    link.createdAt(),
                    link.confirmedAt());
        }
    }

    public record EmailChangeRequest(
            @NotBlank @jakarta.validation.constraints.Email @Size(max = 254)
            String newEmail,

            @NotBlank @Size(max = 256) String currentPassword) {}
}

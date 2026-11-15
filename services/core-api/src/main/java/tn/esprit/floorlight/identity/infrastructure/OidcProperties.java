package tn.esprit.floorlight.identity.infrastructure;

import java.util.List;
import java.util.Map;
import org.springframework.boot.context.properties.ConfigurationProperties;
import tn.esprit.floorlight.identity.domain.OidcProvider;

/**
 * Les fournisseurs d'identité (ADR-051, ADR-070), lus dans l'environnement ({@code .env}). Un
 * fournisseur sans identifiant ni secret n'est pas activé ; Apple demande aussi son équipe, sa clé et
 * sa clé privée ; Facebook et X, l'adresse de leur profil.
 *
 * @param redirectBaseUrl l'adresse publique de Floorlight, devant {@code /api/v1/auth/oidc/…/callback}
 * @param additionalRedirectBaseUrls les autres adresses publiques permises (un tunnel, ADR-075) :
 *     une connexion partie de l'une d'elles y revient
 * @param providers par code de fournisseur ({@code google}, {@code microsoft}, {@code apple},
 *     {@code facebook}, {@code x}, {@code test})
 */
@ConfigurationProperties(prefix = "floorlight.oidc")
public record OidcProperties(
        String redirectBaseUrl, List<String> additionalRedirectBaseUrls, Map<String, Provider> providers) {

    public OidcProperties {
        providers = providers == null ? Map.of() : Map.copyOf(providers);
        additionalRedirectBaseUrls = additionalRedirectBaseUrls == null
                ? List.of()
                : additionalRedirectBaseUrls.stream()
                        .map(String::strip)
                        .filter(url -> !url.isEmpty())
                        .map(url -> url.endsWith("/") ? url.substring(0, url.length() - 1) : url)
                        .toList();
    }

    /**
     * @param issuer l'émetteur attendu dans le jeton ; {@code {tenantid}} y remplace le locataire
     *     Microsoft, lu dans la revendication {@code tid} (OpenID Connect seulement)
     * @param appleTeamId, appleKeyId, applePrivateKey pour le secret client JWT d'Apple seulement
     * @param userInfoUri l'adresse du profil, lue avec le jeton d'accès (OAuth 2.0 seulement)
     * @param scopes les autorisations demandées ; sinon {@code openid email profile}
     */
    public record Provider(
            String clientId,
            String clientSecret,
            String issuer,
            String authorizationUri,
            String tokenUri,
            String jwksUri,
            String appleTeamId,
            String appleKeyId,
            String applePrivateKey,
            String userInfoUri,
            String scopes) {

        boolean isConfigured(OidcProvider provider) {
            if (isBlank(clientId) || isBlank(authorizationUri) || isBlank(tokenUri)) {
                return false;
            }
            if (provider.protocol() == OidcProvider.Protocol.OAUTH2_PROFILE) {
                return !isBlank(clientSecret) && !isBlank(userInfoUri);
            }
            if (isBlank(issuer) || isBlank(jwksUri)) {
                return false;
            }
            return provider == OidcProvider.APPLE
                    ? !isBlank(appleTeamId) && !isBlank(appleKeyId) && !isBlank(applePrivateKey)
                    : !isBlank(clientSecret);
        }

        private static boolean isBlank(String value) {
            return value == null || value.isBlank();
        }

        @Override
        public String toString() {
            return "Provider[" + (issuer == null ? authorizationUri : issuer) + ", secrets masqués]";
        }
    }
}

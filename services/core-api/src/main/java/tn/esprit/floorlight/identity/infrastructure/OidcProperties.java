package tn.esprit.floorlight.identity.infrastructure;

import java.util.Map;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Les fournisseurs OpenID Connect (ADR-051), lus dans l'environnement ({@code .env}). Un fournisseur
 * sans identifiant ni secret est absent ; Apple demande aussi son équipe, sa clé et sa clé privée.
 *
 * @param redirectBaseUrl l'adresse publique de Floorlight, devant {@code /api/v1/auth/oidc/…/callback}
 * @param providers par code de fournisseur ({@code google}, {@code microsoft}, {@code apple}, {@code test})
 */
@ConfigurationProperties(prefix = "floorlight.oidc")
public record OidcProperties(String redirectBaseUrl, Map<String, Provider> providers) {

    public OidcProperties {
        providers = providers == null ? Map.of() : Map.copyOf(providers);
    }

    /**
     * @param issuer l'émetteur attendu dans le jeton ; {@code {tenantid}} y remplace le locataire
     *     Microsoft, lu dans la revendication {@code tid}
     * @param appleTeamId, appleKeyId, applePrivateKey pour le secret client JWT d'Apple seulement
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
            String applePrivateKey) {

        boolean isConfigured(boolean isApple) {
            if (isBlank(clientId)
                    || isBlank(issuer)
                    || isBlank(authorizationUri)
                    || isBlank(tokenUri)
                    || isBlank(jwksUri)) {
                return false;
            }
            return isApple
                    ? !isBlank(appleTeamId) && !isBlank(appleKeyId) && !isBlank(applePrivateKey)
                    : !isBlank(clientSecret);
        }

        private static boolean isBlank(String value) {
            return value == null || value.isBlank();
        }

        @Override
        public String toString() {
            return "Provider[" + issuer + ", secrets masqués]";
        }
    }
}

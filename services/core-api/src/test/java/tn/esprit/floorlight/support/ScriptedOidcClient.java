package tn.esprit.floorlight.support;

import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.web.util.UriComponentsBuilder;
import tn.esprit.floorlight.identity.domain.OidcClient;
import tn.esprit.floorlight.identity.domain.OidcIdentity;
import tn.esprit.floorlight.identity.domain.OidcProvider;
import tn.esprit.floorlight.identity.domain.Pkce;

/**
 * Fournisseur OIDC des tests d'intégration : il donne un code pour une identité choisie par le
 * test, et ne la rend qu'avec le vérificateur PKCE et le {@code nonce} de la demande d'origine.
 */
public class ScriptedOidcClient implements OidcClient {

    private record Grant(String challenge, String nonce, String redirectUri, OidcIdentity identity) {}

    /** L'adresse par défaut et un tunnel permis, comme dans {@code application.yml} (ADR-075). */
    public static final String DEFAULT_BASE = "https://localhost:5443";

    public static final String TUNNEL_BASE = "https://tunnel.floorlight.test";

    private final Map<String, Grant> grants = new ConcurrentHashMap<>();

    @Override
    public Set<OidcProvider> configured() {
        return Set.of(OidcProvider.TEST, OidcProvider.MICROSOFT, OidcProvider.FACEBOOK, OidcProvider.X);
    }

    @Override
    public String authorizationUrl(
            OidcProvider provider, String state, String nonce, String codeChallenge, String redirectBase) {
        return UriComponentsBuilder.fromUriString("https://fournisseur.test/authorize")
                .queryParam("state", state)
                .queryParam("nonce", nonce)
                .queryParam("code_challenge", codeChallenge)
                .queryParam("redirect_uri", redirectUriOf(provider, redirectBase))
                .build()
                .toUriString();
    }

    /** Ce que fait le fournisseur quand la personne accepte : un code lié au défi et au nonce. */
    public String approve(String authorizationUrl, OidcIdentity identity) {
        Map<String, String> query = UriComponentsBuilder.fromUriString(authorizationUrl)
                .build()
                .getQueryParams()
                .toSingleValueMap();
        String code = "code-" + grants.size() + "-" + query.get("state").substring(0, 8);
        grants.put(
                code, new Grant(query.get("code_challenge"), query.get("nonce"), query.get("redirect_uri"), identity));
        return code;
    }

    @Override
    public OidcIdentity identify(
            OidcProvider provider, String code, String codeVerifier, String nonce, String redirectBase) {
        Grant grant = grants.remove(code);
        // Comme un vrai fournisseur : l'adresse de retour de l'échange doit être celle du départ
        if (grant == null
                || !grant.challenge().equals(Pkce.challengeOf(codeVerifier))
                || !grant.nonce().equals(nonce)
                || !grant.redirectUri().equals(redirectUriOf(provider, redirectBase))
                || grant.identity().provider() != provider) {
            throw new OidcFailure("code, vérificateur, nonce ou adresse de retour refusé", null);
        }
        return grant.identity();
    }

    @Override
    public String redirectBaseFor(String origin) {
        return TUNNEL_BASE.equals(origin) ? TUNNEL_BASE : DEFAULT_BASE;
    }

    private String redirectUriOf(OidcProvider provider, String redirectBase) {
        return redirectBaseFor(redirectBase) + "/api/v1/auth/oidc/" + provider.code() + "/callback";
    }

    public void reset() {
        grants.clear();
    }
}

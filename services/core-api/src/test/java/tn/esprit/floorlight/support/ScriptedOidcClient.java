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

    private record Grant(String challenge, String nonce, OidcIdentity identity) {}

    private final Map<String, Grant> grants = new ConcurrentHashMap<>();

    @Override
    public Set<OidcProvider> configured() {
        return Set.of(OidcProvider.TEST, OidcProvider.MICROSOFT, OidcProvider.FACEBOOK, OidcProvider.X);
    }

    @Override
    public String authorizationUrl(OidcProvider provider, String state, String nonce, String codeChallenge) {
        return UriComponentsBuilder.fromUriString("https://fournisseur.test/authorize")
                .queryParam("state", state)
                .queryParam("nonce", nonce)
                .queryParam("code_challenge", codeChallenge)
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
        grants.put(code, new Grant(query.get("code_challenge"), query.get("nonce"), identity));
        return code;
    }

    @Override
    public OidcIdentity identify(OidcProvider provider, String code, String codeVerifier, String nonce) {
        Grant grant = grants.remove(code);
        if (grant == null
                || !grant.challenge().equals(Pkce.challengeOf(codeVerifier))
                || !grant.nonce().equals(nonce)
                || grant.identity().provider() != provider) {
            throw new OidcFailure("code, vérificateur ou nonce refusé", null);
        }
        return grant.identity();
    }

    public void reset() {
        grants.clear();
    }
}

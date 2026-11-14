package tn.esprit.floorlight.identity.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Les règles pures de la connexion sociale (ADR-051), sur des exemples écrits à la main. */
class SocialLoginDomainTest {

    @Test
    void theChallengeOfTheRfc7636ExampleIsThePublishedOne() {
        // RFC 7636, annexe B
        assertThat(Pkce.challengeOf("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"))
                .isEqualTo("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
    }

    @Test
    void aDeviceIsItsBrowserItsSystemAndItsNetworkNeverItsFullAddress() {
        DeviceFingerprint chrome = DeviceFingerprint.of(
                "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko)"
                        + " Chrome/142.0 Safari/537.36",
                // Une seule adresse : celle que le gateway a lue chez le Nginx (ADR-051 D8)
                "197.15.20.33");
        assertThat(chrome.label()).isEqualTo("Chrome sur macOS");
        assertThat(chrome.networkPrefix()).isEqualTo("197.15.20");
        // Une autre machine du même réseau, même navigateur : le même appareil pour l'alerte
        assertThat(DeviceFingerprint.of(
                                "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like"
                                        + " Gecko) Chrome/142.0 Safari/537.36",
                                "197.15.20.90")
                        .material())
                .isEqualTo(chrome.material());
        assertThat(DeviceFingerprint.of(
                                "Mozilla/5.0 (Windows NT 10.0) Gecko/20100101 Firefox/145.0", "2001:db8:1:2:3::4")
                        .networkPrefix())
                .isEqualTo("2001:db8:1:2");
        assertThat(DeviceFingerprint.of(
                                "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Safari/604.1", "")
                        .label())
                .isEqualTo("Safari sur iOS");
        assertThat(DeviceFingerprint.of("Mozilla/5.0 (Windows NT 10.0) Chrome/142.0 Edg/142.0", "1.2.3.4")
                        .label())
                .isEqualTo("Edge sur Windows");
    }

    @Test
    void anEmailHintShowsTheFirstLetterAndTheDomainOnly() {
        assertThat(ExternalIdentityLink.hintOf("joueur@exemple.test")).isEqualTo("j***@exemple.test");
        assertThat(ExternalIdentityLink.hintOf("")).isEmpty();
        assertThat(ExternalIdentityLink.hintOf("sans-arobase")).isEqualTo("***");
    }

    @Test
    void microsoftFacebookAndXNeverVouchForAnAddressGoogleAndAppleDo() {
        assertThat(OidcProvider.MICROSOFT.trustsEmailVerification()).isFalse();
        assertThat(OidcProvider.FACEBOOK.trustsEmailVerification()).isFalse();
        assertThat(OidcProvider.X.trustsEmailVerification()).isFalse();
        assertThat(OidcProvider.GOOGLE.trustsEmailVerification()).isTrue();
        assertThat(OidcProvider.APPLE.trustsEmailVerification()).isTrue();
        assertThat(OidcProvider.fromCode("google")).contains(OidcProvider.GOOGLE);
        assertThat(OidcProvider.fromCode("facebook")).contains(OidcProvider.FACEBOOK);
        assertThat(OidcProvider.fromCode("myspace")).isEmpty();
    }

    @Test
    void googleMicrosoftFacebookAndXAreAlwaysShownTheTestProviderNever() {
        assertThat(OidcProvider.ALWAYS_SHOWN)
                .containsExactly(OidcProvider.GOOGLE, OidcProvider.MICROSOFT, OidcProvider.FACEBOOK, OidcProvider.X);
        assertThat(OidcProvider.FACEBOOK.protocol()).isEqualTo(OidcProvider.Protocol.OAUTH2_PROFILE);
        assertThat(OidcProvider.X.protocol()).isEqualTo(OidcProvider.Protocol.OAUTH2_PROFILE);
        assertThat(OidcProvider.GOOGLE.protocol()).isEqualTo(OidcProvider.Protocol.OPENID_CONNECT);
    }
}

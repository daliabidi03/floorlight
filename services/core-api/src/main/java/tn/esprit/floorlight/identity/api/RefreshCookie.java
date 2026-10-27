package tn.esprit.floorlight.identity.api;

import java.time.Duration;
import org.springframework.http.ResponseCookie;

/**
 * Cookie du jeton de rafraîchissement (ADR-005 §1) : illisible par JavaScript ({@code HttpOnly}),
 * envoyé seulement en HTTPS ({@code Secure}), seulement par Floorlight ({@code SameSite=Strict}) et
 * seulement aux routes d'authentification ({@code Path}).
 */
final class RefreshCookie {

    static final String NAME = "floorlight_refresh";
    static final String PATH = "/api/v1/auth";

    private RefreshCookie() {}

    /** Le cookie vit exactement aussi longtemps que le jeton de rafraîchissement qu'il porte. */
    static String of(String refreshToken, Duration lifetime) {
        return base(refreshToken).maxAge(lifetime).build().toString();
    }

    static String cleared() {
        return base("").maxAge(Duration.ZERO).build().toString();
    }

    private static ResponseCookie.ResponseCookieBuilder base(String value) {
        return ResponseCookie.from(NAME, value)
                .httpOnly(true)
                .secure(true)
                .sameSite("Strict")
                .path(PATH);
    }
}

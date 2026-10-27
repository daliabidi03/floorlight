package tn.esprit.floorlight.identity.application;

import java.time.Instant;

/**
 * Jetons d'une session ouverte : le jeton d'accès (renvoyé dans la réponse, gardé en mémoire par
 * l'interface) et le jeton de rafraîchissement (posé dans un cookie {@code HttpOnly}).
 */
public record SessionTokens(
        String accessToken, Instant accessTokenExpiresAt, String refreshToken, Instant refreshTokenExpiresAt) {

    @Override
    public String toString() {
        return "SessionTokens[masqués, accès jusqu'à " + accessTokenExpiresAt + "]";
    }
}

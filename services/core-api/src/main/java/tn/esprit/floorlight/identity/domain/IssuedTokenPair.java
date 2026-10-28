package tn.esprit.floorlight.identity.domain;

import java.time.Instant;
import java.util.Objects;
import tn.esprit.floorlight.shared.SensitiveText;

/**
 * Paire de jetons remise lors d'une rotation (ADR-005 §1). Le jeton remplacé la garde, chiffrée,
 * pendant la fenêtre de grâce : présenté de nouveau, il rend exactement la même paire. Les jetons
 * sont des {@link SensitiveText} : jamais écrits en clair, ni en base ni dans un journal.
 */
public record IssuedTokenPair(SensitiveText accessToken, Instant accessTokenExpiresAt, SensitiveText refreshToken) {

    public IssuedTokenPair {
        Objects.requireNonNull(accessToken, "accessToken");
        Objects.requireNonNull(accessTokenExpiresAt, "accessTokenExpiresAt");
        Objects.requireNonNull(refreshToken, "refreshToken");
    }
}

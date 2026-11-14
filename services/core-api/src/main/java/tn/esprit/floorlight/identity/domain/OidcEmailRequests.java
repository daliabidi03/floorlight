package tn.esprit.floorlight.identity.domain;

import java.time.Instant;
import java.util.Optional;

/** Les identités en attente d'une adresse ; chacune ne se consomme qu'une fois. */
public interface OidcEmailRequests {

    void save(OidcEmailRequest request, Instant now);

    /** La demande de ce jeton, encore valable, marquée utilisée ; vide sinon. */
    Optional<OidcEmailRequest> consume(String tokenHash, Instant now);
}

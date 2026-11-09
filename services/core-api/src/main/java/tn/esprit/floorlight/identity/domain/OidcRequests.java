package tn.esprit.floorlight.identity.domain;

import java.time.Instant;
import java.util.Optional;

/** Les demandes en cours chez les fournisseurs ; chacune ne se consomme qu'une fois. */
public interface OidcRequests {

    void save(OidcRequest request, Instant now);

    /** La demande de ce {@code state}, encore valable, marquée utilisée ; vide sinon. */
    Optional<OidcRequest> consume(String stateHash, Instant now);
}

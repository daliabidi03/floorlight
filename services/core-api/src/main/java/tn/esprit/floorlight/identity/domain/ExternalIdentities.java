package tn.esprit.floorlight.identity.domain;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Les liaisons entre comptes et identités des fournisseurs (EXT-50). */
public interface ExternalIdentities {

    Optional<ExternalIdentityLink> findByProviderAndSubject(OidcProvider provider, String subject);

    Optional<ExternalIdentityLink> findPendingByTokenHash(String tokenHash);

    List<ExternalIdentityLink> findAllOf(UUID userId);

    void save(ExternalIdentityLink link);

    /** La liaison en attente devient active ; faux si elle ne l'était plus. */
    boolean confirm(UUID linkId, Instant now);

    boolean delete(UUID linkId, UUID userId);

    void deleteAllOf(UUID userId);
}

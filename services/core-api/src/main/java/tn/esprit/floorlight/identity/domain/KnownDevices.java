package tn.esprit.floorlight.identity.domain;

import java.time.Instant;
import java.util.UUID;

/**
 * Les appareils déjà vus pour chaque compte (EXT-52) : une empreinte HMAC du navigateur et du réseau,
 * jamais l'adresse IP en clair. Un appareil nouveau, sur un compte qui en connaissait déjà un,
 * déclenche l'alerte de nouvelle connexion.
 */
public interface KnownDevices {

    enum Recognition {
        /** Déjà vu pour ce compte. */
        KNOWN,
        /** Inconnu, alors que le compte en connaissait d'autres : l'alerte part. */
        NEW_DEVICE,
        /** Le tout premier appareil du compte, celui de l'inscription : pas d'alerte. */
        FIRST_DEVICE
    }

    /** Reconnaît l'appareil, puis le retient dans tous les cas. */
    Recognition remember(UUID userId, String fingerprint, Instant now);

    void forgetAllOf(UUID userId);
}

package tn.esprit.floorlight.audit.domain;

import java.time.Instant;
import java.util.UUID;

/** Identifiants des actions d'audit déjà reçues des autres services (livraison au moins une fois). */
public interface ExternalAuditEvents {

    /** Retient l'événement ; faux s'il avait déjà été reçu (il ne doit pas être inscrit deux fois). */
    boolean registerIfNew(UUID eventId, String service, Instant receivedAt);
}

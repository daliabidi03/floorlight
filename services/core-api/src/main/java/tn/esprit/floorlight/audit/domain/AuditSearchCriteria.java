package tn.esprit.floorlight.audit.domain;

import java.time.Instant;
import java.util.UUID;

/** Filtres de l'écran « Journal d'audit » ; un filtre {@code null} est ignoré. */
public record AuditSearchCriteria(
        String action, UUID actorId, String targetType, String targetId, Instant from, Instant to) {}

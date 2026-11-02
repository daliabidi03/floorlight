package tn.esprit.floorlight.identity.domain;

import java.time.Instant;
import java.util.UUID;

/**
 * Une vue enregistrée d'un écran d'administration (ADR-022 D11) : son nom, et l'état de l'écran
 * (filtres, colonnes, tri) en JSON.
 */
public record SavedView(UUID id, UUID userId, SavedViewScreen screen, String name, String state, Instant createdAt) {}

package tn.esprit.floorlight.identity.application;

import java.time.Instant;
import java.util.UUID;

/**
 * Une session ouverte (EXT-102) : une connexion et ses rafraîchissements.
 *
 * @param deviceLabel « Chrome sur macOS » ; nul si l'appareil n'est pas connu
 * @param isCurrent la session de ce navigateur
 */
public record ActiveSession(UUID id, String deviceLabel, Instant startedAt, Instant lastActiveAt, boolean isCurrent) {}

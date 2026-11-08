package tn.esprit.floorlight.identity.domain;

import java.time.Instant;
import java.util.UUID;

/** Un instrument de la liste de suivi d'un utilisateur (EXT-42). */
public record WatchlistItem(UUID userId, String symbol, Instant addedAt) {}

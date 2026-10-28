package tn.esprit.floorlight.market.domain;

import java.time.Instant;

/**
 * Santé d'un fournisseur de cotations réelles. Pendant un repli de ses instruments sur le mode
 * Simulé, {@code fallbackReason} vaut {@code QUOTA} ou {@code UNAVAILABLE} et {@code retryAt} donne
 * le prochain essai ; hors repli, ces champs sont nuls.
 */
public record ProviderState(
        String provider,
        String name,
        Instant lastSuccessAt,
        String fallbackReason,
        Instant fallbackSince,
        Instant retryAt) {}

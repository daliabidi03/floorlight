package tn.esprit.floorlight.market.domain;

import java.time.Instant;

/**
 * État du fournisseur de cotations réelles publié par market-engine en mode Réel différé (ADR-007
 * D17). Pendant un repli sur le mode Simulé, {@code fallbackReason} vaut {@code QUOTA} ou
 * {@code UNAVAILABLE} et {@code retryAt} donne le prochain essai ; hors repli, ces champs sont nuls.
 */
public record RealDelayedState(
        String provider, Instant lastSuccessAt, String fallbackReason, Instant fallbackSince, Instant retryAt) {}

package tn.esprit.floorlight.trading.domain;

import java.util.UUID;

/**
 * Un ordre a changé (exécution, attente, refus, annulation, expiration) : après la validation de la
 * transaction, son propriétaire en est prévenu en temps réel (TRD-03).
 */
public record OrderUpdated(UUID ownerId, UUID orderId, UUID portfolioId, String symbol, OrderStatus status) {}

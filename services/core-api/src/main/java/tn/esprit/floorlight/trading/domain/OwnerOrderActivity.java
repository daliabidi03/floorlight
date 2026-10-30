package tn.esprit.floorlight.trading.domain;

import java.time.Instant;
import java.util.UUID;

/**
 * L'activité de trading d'un propriétaire (ADM-09).
 *
 * @param recentOrders ordres passés depuis la date demandée
 * @param lastOrderAt son dernier ordre, toutes dates confondues
 */
public record OwnerOrderActivity(UUID ownerId, long recentOrders, Instant lastOrderAt) {}

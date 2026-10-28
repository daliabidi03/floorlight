package tn.esprit.floorlight.portfolio.application;

import java.util.Set;
import java.util.UUID;

/** L'utilisateur connecté qui agit sur ses portefeuilles, et ses rôles (pour le journal d'audit). */
public record PortfolioOwner(UUID id, Set<String> roles) {

    public PortfolioOwner {
        roles = Set.copyOf(roles);
    }
}

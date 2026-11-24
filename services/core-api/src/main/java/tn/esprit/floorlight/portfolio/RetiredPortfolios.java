package tn.esprit.floorlight.portfolio;

import java.util.Set;
import java.util.UUID;

/**
 * Les portefeuilles d'exemple retirés d'un compte (ADR-107 D4) : leurs exécutions restent en base mais
 * sortent de l'historique, de l'export et des bilans de leur titulaire, comme le portefeuille lui-même.
 */
public interface RetiredPortfolios {

    Set<UUID> idsOf(UUID ownerId);
}

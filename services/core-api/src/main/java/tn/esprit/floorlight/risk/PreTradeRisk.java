package tn.esprit.floorlight.risk;

import java.util.Optional;
import java.util.UUID;

/**
 * API du module « Risque » pour le trading (RSK-01) : chaque ordre passé à la main est revérifié
 * face aux limites du portefeuille, l'aperçu de l'écran n'étant jamais pris pour acquis.
 */
public interface PreTradeRisk {

    /** La raison du blocage, en langage simple, si l'ordre franchit une limite bloquante. */
    Optional<String> blockingReason(UUID ownerId, UUID portfolioId, PlannedTrade trade);
}

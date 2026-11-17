package tn.esprit.floorlight.risk;

import java.util.Optional;
import java.util.UUID;

/**
 * API du module « Risque » pour le trading (RSK-01) : chaque ordre passé à la main est revérifié
 * face aux limites du portefeuille, l'aperçu de l'écran n'étant jamais pris pour acquis.
 */
public interface PreTradeRisk {

    /** Le feu et, s'il est rouge, la raison du blocage en langage simple. */
    PreTradeVerdict verdict(UUID ownerId, UUID portfolioId, PlannedTrade trade);

    /** La raison du blocage, en langage simple, si l'ordre franchit une limite bloquante. */
    default Optional<String> blockingReason(UUID ownerId, UUID portfolioId, PlannedTrade trade) {
        return verdict(ownerId, portfolioId, trade).blockingReason();
    }

    /**
     * Le verdict au passage de l'ordre.
     *
     * @param light {@code GREEN}, {@code ORANGE} ou {@code RED}
     */
    record PreTradeVerdict(String light, Optional<String> blockingReason) {}
}

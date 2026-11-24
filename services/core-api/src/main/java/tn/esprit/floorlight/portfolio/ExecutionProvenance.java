package tn.esprit.floorlight.portfolio;

import java.util.Collection;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import tn.esprit.floorlight.market.PriceMode;

/**
 * Les modes des prix auxquels les exécutions d'un portefeuille ont eu lieu (ADR-107 D3), fournis par
 * le trading qui les enregistre (même principe que {@code WatchedSymbolSource}, ADR-016 D10) : un
 * portefeuille dit « provenance mixte » s'il mêle par exemple Réel différé et Rejeu historique.
 */
public interface ExecutionProvenance {

    /** Un résumé par portefeuille demandé ; un portefeuille sans exécution a un résumé vide. */
    Map<UUID, PriceModes> of(Collection<UUID> portfolioIds);

    /**
     * @param modes les modes des prix enregistrés
     * @param unrecordedCount les exécutions dont la source n'a pas été enregistrée (avant le 18/11/2026)
     */
    record PriceModes(Set<PriceMode> modes, long unrecordedCount) {

        public static final PriceModes NONE = new PriceModes(Set.of(), 0);

        public PriceModes {
            modes = Set.copyOf(modes);
        }

        /** Plus d'un mode : des exécutions faites à des prix de natures différentes. */
        public boolean isMixed() {
            return modes.size() > 1;
        }
    }
}

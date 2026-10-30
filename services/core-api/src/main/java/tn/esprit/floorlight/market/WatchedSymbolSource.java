package tn.esprit.floorlight.market;

import java.util.Set;

/**
 * Instruments regardés en ce moment : une fiche ou un tableau ouvert (abonnement aux cotations),
 * une position ouverte, un ordre en attente. Ils sont relevés en priorité chez Yahoo par
 * market-engine (ADR-016 D10). Chaque module qui en connaît fournit sa source.
 */
public interface WatchedSymbolSource {

    Set<String> watchedSymbols();
}

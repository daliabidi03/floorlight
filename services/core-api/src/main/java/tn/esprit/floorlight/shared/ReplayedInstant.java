package tn.esprit.floorlight.shared;

import java.time.Instant;
import java.util.Optional;

/**
 * L'instant rejoué, s'il y en a un. Vide sur la plateforme : market-engine juge chaque ordre et
 * chaque risque à son heure à lui (celle du marché simulé, rejoué ou réel). Rempli seulement par
 * le rejeu des clients de démonstration (ADR-017) : un ordre est jugé à son instant passé, avec les
 * vrais horaires de sa place, et son risque avec les seules clôtures connues à cet instant.
 */
public interface ReplayedInstant {

    Optional<Instant> current();
}

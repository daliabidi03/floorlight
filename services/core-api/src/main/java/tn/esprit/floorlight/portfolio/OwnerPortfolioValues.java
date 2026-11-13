package tn.esprit.floorlight.portfolio;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * API du module « Portefeuilles » pour Dali (EXT-103) : les portefeuilles d'un propriétaire, à leur
 * valeur du moment (F-TRD-02), pour répondre « combien vaut mon portefeuille ». Lecture seule, et
 * seulement ceux du compte qui demande.
 */
public interface OwnerPortfolioValues {

    List<OwnedPortfolioValue> valuesOf(UUID ownerId);

    /** Montants dans la devise de référence du portefeuille ; {@code isPersonal} : ni concours, ni exemple. */
    record OwnedPortfolioValue(
            String name,
            String referenceCurrency,
            BigDecimal initialCapital,
            BigDecimal cash,
            BigDecimal totalValue,
            BigDecimal profitSinceStart,
            boolean isPersonal) {}
}

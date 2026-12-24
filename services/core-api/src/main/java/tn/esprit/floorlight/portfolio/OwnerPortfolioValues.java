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

    /** Ce que chaque position ouverte a fait gagner ou perdre depuis la clôture précédente (F-TRD-02). */
    List<PortfolioMove> movesOf(UUID ownerId);

    /**
     * @param positions les positions dont le cours et la clôture précédente sont connus
     * @param unknownSymbols les autres : leur effet n'est pas connu
     */
    record PortfolioMove(
            String name,
            String currency,
            boolean isPersonal,
            List<PositionMove> positions,
            List<String> unknownSymbols) {}

    /** Quantité × (dernier cours − clôture précédente) × taux du moment, en devise du portefeuille. */
    record PositionMove(String symbol, BigDecimal dayChange) {}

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

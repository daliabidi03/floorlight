package tn.esprit.floorlight.market;

import java.util.Optional;

/** Taux de change entre deux devises, lus dans les cotations des paires du catalogue. */
public interface ExchangeRates {

    /** Vide si aucune cotation ne relie les deux devises (pas encore reçue). */
    Optional<ExchangeRate> rate(String from, String to);
}

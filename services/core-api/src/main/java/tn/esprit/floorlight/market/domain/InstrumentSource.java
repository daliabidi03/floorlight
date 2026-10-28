package tn.esprit.floorlight.market.domain;

import java.util.List;
import tn.esprit.floorlight.market.InstrumentTerms;

/** Où core-api lit le catalogue : market-engine, par son API interne (ADR-012 D6). */
public interface InstrumentSource {

    /** Tous les instruments actifs ; lève {@link InstrumentSourceUnavailable} si la source ne répond pas. */
    List<InstrumentTerms> fetchAll();

    /** La source n'a pas répondu, ou pas lisiblement. */
    class InstrumentSourceUnavailable extends RuntimeException {

        public InstrumentSourceUnavailable(String message, Throwable cause) {
            super(message, cause);
        }
    }
}

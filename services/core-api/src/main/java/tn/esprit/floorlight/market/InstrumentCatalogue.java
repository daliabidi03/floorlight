package tn.esprit.floorlight.market;

import java.util.List;
import java.util.Optional;

/** Instruments du catalogue, relus auprès de market-engine chaque minute (ADR-012 D6). */
public interface InstrumentCatalogue {

    Optional<InstrumentTerms> find(String symbol);

    List<InstrumentTerms> all();
}

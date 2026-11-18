package tn.esprit.floorlight.market.infrastructure;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.market.domain.InstrumentSource;

/** Le catalogue lu par l'API interne de market-engine : {@code GET /internal/v1/instruments}. */
@Component
class MarketEngineInstrumentSource implements InstrumentSource {

    static final String INSTRUMENTS_PATH = "/internal/v1/instruments";

    private final RestClient client;

    MarketEngineInstrumentSource(@Qualifier("marketEngineRestClient") RestClient client) {
        this.client = client;
    }

    /** Une ligne de la réponse ; les champs non lus (fournisseur…) sont ignorés. */
    record InstrumentPayload(
            String symbol,
            String name,
            String assetClass,
            String marketCode,
            String currency,
            BigDecimal tickSize,
            BigDecimal lotSize,
            boolean isTradable,
            String isin) {}

    @Override
    public List<InstrumentTerms> fetchAll() {
        try {
            InstrumentPayload[] payload =
                    client.get().uri(INSTRUMENTS_PATH).retrieve().body(InstrumentPayload[].class);
            if (payload == null) {
                throw new InstrumentSourceUnavailable("réponse vide", null);
            }
            return Arrays.stream(payload)
                    .map(item -> new InstrumentTerms(
                            item.symbol(),
                            item.name(),
                            item.assetClass(),
                            item.marketCode(),
                            item.currency(),
                            item.tickSize(),
                            item.lotSize(),
                            item.isTradable(),
                            Optional.ofNullable(item.isin())))
                    .toList();
        } catch (RestClientException failure) {
            throw new InstrumentSourceUnavailable(failure.getClass().getSimpleName(), failure);
        }
    }
}

package tn.esprit.floorlight.demo.infrastructure;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import tn.esprit.floorlight.demo.domain.RealHistory;
import tn.esprit.floorlight.demo.domain.ReplayedSession;
import tn.esprit.floorlight.shared.DemoReplayProfile;

/**
 * Séances réelles lues chez market-engine ({@code /internal/v1/history/real-daily}) : seulement les
 * instruments bien couverts par une source réelle, jamais un historique synthétique (ADR-017).
 */
@Component
@Profile(DemoReplayProfile.NAME)
class MarketEngineRealHistory implements RealHistory {

    static final String PATH = "/internal/v1/history/real-daily?from={from}&to={to}";

    private final RestClient client;

    MarketEngineRealHistory(@Qualifier("marketEngineRestClient") RestClient client) {
        this.client = client;
    }

    record DayPayload(
            LocalDate day,
            BigDecimal open,
            BigDecimal high,
            BigDecimal low,
            BigDecimal close,
            long volume,
            Instant opensAt,
            Instant closesAt) {}

    record InstrumentPayload(String symbol, String assetClass, String currency, List<DayPayload> days) {}

    record HistoryPayload(List<InstrumentPayload> instruments) {}

    @Override
    public List<InstrumentHistory> load(LocalDate firstDay, LocalDate lastDay) {
        HistoryPayload payload =
                client.get().uri(PATH, firstDay, lastDay).retrieve().body(HistoryPayload.class);
        return Objects.requireNonNull(payload, "historique réel sans réponse").instruments().stream()
                .map(MarketEngineRealHistory::historyOf)
                .toList();
    }

    /** La clôture de la veille de chaque séance : celle de la séance précédente, sinon son ouverture. */
    private static InstrumentHistory historyOf(InstrumentPayload instrument) {
        List<ReplayedSession> sessions = new ArrayList<>(instrument.days().size());
        BigDecimal previousClose = null;
        for (DayPayload day : instrument.days()) {
            sessions.add(new ReplayedSession(
                    instrument.symbol(),
                    day.day(),
                    day.open(),
                    day.high(),
                    day.low(),
                    day.close(),
                    day.volume(),
                    previousClose == null ? day.open() : previousClose,
                    day.opensAt(),
                    day.closesAt()));
            previousClose = day.close();
        }
        return new InstrumentHistory(instrument.symbol(), instrument.assetClass(), instrument.currency(), sessions);
    }
}

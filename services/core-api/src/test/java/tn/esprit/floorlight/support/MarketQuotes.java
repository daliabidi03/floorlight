package tn.esprit.floorlight.support;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicLong;
import tn.esprit.floorlight.market.application.QuoteCache;
import tn.esprit.floorlight.market.domain.MarketFeedStatus;
import tn.esprit.floorlight.market.domain.Quote;
import tn.esprit.floorlight.market.domain.QuoteSource;

/** Dépose des cotations dans le cache de core-api, comme si market-engine les avait publiées. */
public final class MarketQuotes {

    private static final AtomicLong SEQUENCE = new AtomicLong();

    private MarketQuotes() {}

    public static void publish(QuoteCache cache, String symbol, String price) {
        publish(cache, symbol, price, QuoteSource.REAL_DELAYED);
    }

    /** L'état du fil que market-engine publie chaque seconde : le moteur est dans ce mode (ADR-107 D2). */
    public static void engineIn(QuoteCache cache, QuoteSource mode) {
        cache.updateStatus(new MarketFeedStatus(mode.name(), mode, false, 1_000, Instant.now(), null, null));
    }

    /** Une cotation d'un mode donné : Simulé, Rejeu historique ou Réel différé (ADR-107). */
    public static void publish(QuoteCache cache, String symbol, String price, QuoteSource source) {
        BigDecimal value = new BigDecimal(price);
        long sequence = SEQUENCE.incrementAndGet();
        // Toujours plus récente que la précédente : le cache garde la dernière (Quote#isNewerThan)
        Instant generatedAt = Instant.now().plusNanos(sequence * 1_000);
        cache.update(
                new Quote(symbol, value, value, value, value, value, 0, sequence, generatedAt, generatedAt, source));
    }
}

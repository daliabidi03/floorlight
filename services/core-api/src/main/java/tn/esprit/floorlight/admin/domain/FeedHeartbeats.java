package tn.esprit.floorlight.admin.domain;

import java.time.Instant;
import java.util.List;

/**
 * Ce que publient les processus de market-engine dans Redis (ADM-12) : l'état du fil des prix et de
 * ses fournisseurs, et celui de la collecte des actualités. Nul ce qui n'a jamais été publié.
 */
public record FeedHeartbeats(PriceFeed priceFeed, NewsFeed newsFeed) {

    /** @param mode {@code SIMULATED}, {@code HISTORICAL_REPLAY} ou {@code REAL_DELAYED} */
    public record PriceFeed(String mode, Instant heartbeatAt, List<Provider> providers) {

        public PriceFeed {
            providers = List.copyOf(providers);
        }
    }

    /** @param fallbackReason pourquoi la plateforme simule ses prix à la place, nul s'il répond */
    public record Provider(String code, String name, Instant lastSuccessAt, String fallbackReason) {}

    public record NewsFeed(Instant heartbeatAt, Instant lastRunAt, int feedsRead, List<String> feedsFailed) {

        public NewsFeed {
            feedsFailed = List.copyOf(feedsFailed);
        }
    }
}

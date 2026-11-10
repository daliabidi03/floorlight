package tn.esprit.floorlight.admin.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Les sources de données jugées à partir de leurs battements (ADM-12). */
class DataSourcesHealthTest {

    private static final Instant NOW = Instant.parse("2026-10-30T21:00:00Z");

    private static FeedHeartbeats.NewsFeed news(Instant heartbeat, String... failed) {
        return new FeedHeartbeats.NewsFeed(heartbeat, NOW.minusSeconds(600), 72, List.of(failed));
    }

    private static FeedHeartbeats.PriceFeed priceFeed(Instant heartbeat, FeedHeartbeats.Provider... providers) {
        return new FeedHeartbeats.PriceFeed("REAL_DELAYED", heartbeat, List.of(providers));
    }

    @Test
    void sourcesThatSpeakAreOkAndAnInterruptedProviderIsDegradedWithItsCoverage() {
        List<SourceStatus> sources = DataSourcesHealth.of(
                new FeedHeartbeats(
                        priceFeed(
                                NOW.minusSeconds(4),
                                new FeedHeartbeats.Provider(
                                        "BCT",
                                        "Banque centrale de Tunisie",
                                        NOW.minusSeconds(40),
                                        null,
                                        12,
                                        12,
                                        List.of()),
                                new FeedHeartbeats.Provider(
                                        "YAHOO_FINANCE",
                                        "Yahoo Finance",
                                        NOW.minusSeconds(900),
                                        "QUOTA",
                                        990,
                                        985,
                                        List.of())),
                        news(NOW.minusSeconds(30))),
                NOW);

        assertThat(sources)
                .extracting(SourceStatus::code, SourceStatus::state)
                .containsExactly(
                        tuple("PRICE_FEED", SourceState.OK),
                        tuple("BCT", SourceState.OK),
                        tuple("YAHOO_FINANCE", SourceState.DEGRADED),
                        tuple("NEWS_FEED", SourceState.OK));
        // EXT-56 : jamais un prix simulé à la place d'un vrai ; EXT-57 : la couverture de la source
        assertThat(sources.get(2).detail())
                .isEqualTo("Fil interrompu (quota atteint) : ses instruments gardent leur dernier vrai cours, "
                        + "jamais un prix simulé.");
        assertThat(sources.get(2).instruments()).isEqualTo(990);
        assertThat(sources.get(2).realPrices()).isEqualTo(985);
        assertThat(sources.getFirst().instruments()).isNull();
        assertThat(sources.get(2).lastSuccessAt()).isEqualTo(NOW.minusSeconds(900));
    }

    @Test
    void aSymbolUnknownToTheProviderIsNamedWithoutDegradingIt() {
        // EXT-59 : un symbole inconnu (HTTP 404) ne concerne que son instrument
        List<SourceStatus> sources = DataSourcesHealth.of(
                new FeedHeartbeats(
                        priceFeed(
                                NOW.minusSeconds(4),
                                new FeedHeartbeats.Provider(
                                        "YAHOO_FINANCE",
                                        "Yahoo Finance",
                                        NOW.minusSeconds(2),
                                        null,
                                        990,
                                        989,
                                        List.of("ZZZ"))),
                        news(NOW.minusSeconds(30))),
                NOW);

        SourceStatus yahoo = sources.get(1);
        assertThat(yahoo.state()).isEqualTo(SourceState.OK);
        assertThat(yahoo.detail()).isEqualTo("Symboles inconnus de ce fournisseur : ZZZ.");
    }

    @Test
    void aFeedSilentForTooLongIsSaidSilent() {
        List<SourceStatus> sources = DataSourcesHealth.of(
                new FeedHeartbeats(priceFeed(NOW.minusSeconds(31)), news(NOW.minusSeconds(121))), NOW);

        assertThat(sources).extracting(SourceStatus::state).containsExactly(SourceState.SILENT, SourceState.SILENT);
        assertThat(sources.getFirst().detail()).isEqualTo("Plus aucun battement depuis plus de 30 secondes.");
    }

    @Test
    void failedNewsFeedsAreNamed() {
        SourceStatus news = DataSourcesHealth.of(
                        new FeedHeartbeats(priceFeed(NOW), news(NOW, "FED_PRESS", "ECB_PRESS")), NOW)
                .getLast();

        assertThat(news.state()).isEqualTo(SourceState.DEGRADED);
        assertThat(news.detail()).isEqualTo("2 flux sur 74 en échec : FED_PRESS, ECB_PRESS.");
    }

    @Test
    void nothingPublishedMeansNothingIsKnownAlive() {
        List<SourceStatus> sources = DataSourcesHealth.of(new FeedHeartbeats(null, null), NOW);

        assertThat(sources).extracting(SourceStatus::state).containsExactly(SourceState.SILENT, SourceState.SILENT);
        assertThat(sources.getFirst().detail())
                .isEqualTo("Aucun état publié : fil des prix arrêté, ou Redis injoignable.");
    }
}

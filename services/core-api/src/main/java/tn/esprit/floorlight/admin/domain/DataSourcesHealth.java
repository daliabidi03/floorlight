package tn.esprit.floorlight.admin.domain;

import java.time.Duration;
import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;

/**
 * Les sources de données jugées à partir de leurs battements (ADM-12). Mêmes seuils que les
 * vérifications de santé de market-engine : le fil des prix publie toutes les 5 s et se tait au
 * plus 30 s ; une collecte des actualités peut durer une minute, silence admis de 2 minutes.
 */
public final class DataSourcesHealth {

    static final Duration PRICE_FEED_SILENCE = Duration.ofSeconds(30);
    static final Duration NEWS_FEED_SILENCE = Duration.ofMinutes(2);
    static final String PRICE_FEED = "PRICE_FEED";
    static final String NEWS_FEED = "NEWS_FEED";
    static final String REAL_HISTORY = "REAL_HISTORY";
    /** Vérifié à chaque relevé horaire des données officielles : silence admis de 3 heures. */
    static final Duration HISTORY_CHECK_SILENCE = Duration.ofHours(3);

    private static final DateTimeFormatter FRENCH_DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private DataSourcesHealth() {}

    public static List<SourceStatus> of(FeedHeartbeats heartbeats, Instant now) {
        List<SourceStatus> sources = new ArrayList<>();
        FeedHeartbeats.PriceFeed priceFeed = heartbeats.priceFeed();
        if (priceFeed == null) {
            sources.add(new SourceStatus(
                    PRICE_FEED,
                    "Fil des prix",
                    SourceState.SILENT,
                    null,
                    "Aucun état publié : fil des prix arrêté, ou Redis injoignable."));
        } else {
            boolean isSilent = isOlderThan(priceFeed.heartbeatAt(), now, PRICE_FEED_SILENCE);
            sources.add(new SourceStatus(
                    PRICE_FEED,
                    "Fil des prix",
                    isSilent ? SourceState.SILENT : SourceState.OK,
                    priceFeed.heartbeatAt(),
                    isSilent ? "Plus aucun battement depuis plus de 30 secondes." : null));
            priceFeed.providers().forEach(provider -> sources.add(providerStatus(provider)));
        }
        sources.add(newsStatus(heartbeats.newsFeed(), now));
        if (heartbeats.history() != null) {
            sources.add(historyStatus(heartbeats.history(), now));
        }
        return sources;
    }

    private static SourceStatus providerStatus(FeedHeartbeats.Provider provider) {
        boolean isFallingBack = provider.fallbackReason() != null;
        return new SourceStatus(
                provider.code(),
                provider.name(),
                isFallingBack ? SourceState.DEGRADED : SourceState.OK,
                provider.lastSuccessAt(),
                detailOf(provider),
                provider.instruments(),
                provider.realPrices());
    }

    private static String detailOf(FeedHeartbeats.Provider provider) {
        if (provider.fallbackReason() != null) {
            return "Fil interrompu (" + reasonOf(provider.fallbackReason())
                    + ") : ses instruments gardent leur dernier vrai cours, jamais un prix simulé.";
        }
        if (!provider.notFound().isEmpty()) {
            return "Symboles inconnus de ce fournisseur : " + String.join(", ", provider.notFound()) + ".";
        }
        return null;
    }

    private static String reasonOf(String fallbackReason) {
        return switch (fallbackReason) {
            case "QUOTA" -> "quota atteint";
            case "UNAVAILABLE" -> "source indisponible";
            default -> fallbackReason;
        };
    }

    private static SourceStatus newsStatus(FeedHeartbeats.NewsFeed news, Instant now) {
        if (news == null || isOlderThan(news.heartbeatAt(), now, NEWS_FEED_SILENCE)) {
            return new SourceStatus(
                    NEWS_FEED,
                    "Actualités",
                    SourceState.SILENT,
                    news == null ? null : news.lastRunAt(),
                    "La collecte des actualités ne donne plus signe de vie.");
        }
        if (!news.feedsFailed().isEmpty()) {
            return new SourceStatus(
                    NEWS_FEED,
                    "Actualités",
                    SourceState.DEGRADED,
                    news.lastRunAt(),
                    news.feedsFailed().size() + " flux sur "
                            + (news.feedsRead() + news.feedsFailed().size()) + " en échec : "
                            + String.join(", ", news.feedsFailed()) + ".");
        }
        return new SourceStatus(NEWS_FEED, "Actualités", SourceState.OK, news.lastRunAt(), null);
    }

    private static SourceStatus historyStatus(FeedHeartbeats.History history, Instant now) {
        if (isOlderThan(history.checkedAt(), now, HISTORY_CHECK_SILENCE)) {
            return new SourceStatus(
                    REAL_HISTORY,
                    "Historique réel",
                    SourceState.SILENT,
                    history.checkedAt(),
                    "Plus vérifié depuis plus de 3 heures.");
        }
        if (history.late() > 0) {
            return new SourceStatus(
                    REAL_HISTORY,
                    "Historique réel",
                    SourceState.DEGRADED,
                    history.checkedAt(),
                    history.late() + (history.late() > 1 ? " instruments sur " : " instrument sur ")
                            + history.instruments()
                            + (history.late() > 1 ? " ont leur" : " a sa")
                            + " dernière séance il y a plus de 2 jours ouvrés (la plus ancienne : "
                            + history.oldestLastDay().format(FRENCH_DATE) + ").");
        }
        return new SourceStatus(REAL_HISTORY, "Historique réel", SourceState.OK, history.checkedAt(), null);
    }

    private static boolean isOlderThan(Instant heartbeat, Instant now, Duration silence) {
        return heartbeat == null || heartbeat.isBefore(now.minus(silence));
    }
}

package tn.esprit.floorlight.identity.infrastructure;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.identity.domain.WatchlistItem;
import tn.esprit.floorlight.identity.domain.Watchlists;

/** Listes de suivi en SQL (JDBC). */
@Repository
class JdbcWatchlists implements Watchlists {

    private final JdbcClient jdbc;

    JdbcWatchlists(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public List<WatchlistItem> findAllOf(UUID userId) {
        return jdbc.sql("SELECT user_id, symbol, added_at FROM core.watchlist_items WHERE user_id = :userId"
                        + " ORDER BY added_at, symbol")
                .param("userId", userId)
                .query((row, rowNumber) -> new WatchlistItem(
                        row.getObject("user_id", UUID.class),
                        row.getString("symbol"),
                        row.getObject("added_at", OffsetDateTime.class).toInstant()))
                .list();
    }

    @Override
    public int count(UUID userId) {
        return jdbc.sql("SELECT count(*) FROM core.watchlist_items WHERE user_id = :userId")
                .param("userId", userId)
                .query(Integer.class)
                .single();
    }

    @Override
    public void add(WatchlistItem item) {
        jdbc.sql("INSERT INTO core.watchlist_items (user_id, symbol, added_at) VALUES (:userId, :symbol, :addedAt)"
                        + " ON CONFLICT (user_id, symbol) DO NOTHING")
                .param("userId", item.userId())
                .param("symbol", item.symbol())
                .param("addedAt", OffsetDateTime.ofInstant(item.addedAt(), ZoneOffset.UTC))
                .update();
    }

    @Override
    public void remove(UUID userId, String symbol) {
        jdbc.sql("DELETE FROM core.watchlist_items WHERE user_id = :userId AND symbol = :symbol")
                .param("userId", userId)
                .param("symbol", symbol)
                .update();
    }

    @Override
    public void deleteAllOf(UUID userId) {
        jdbc.sql("DELETE FROM core.watchlist_items WHERE user_id = :userId")
                .param("userId", userId)
                .update();
    }
}

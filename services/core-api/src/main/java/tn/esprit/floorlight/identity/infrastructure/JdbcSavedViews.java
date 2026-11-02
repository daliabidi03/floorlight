package tn.esprit.floorlight.identity.infrastructure;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.identity.domain.SavedView;
import tn.esprit.floorlight.identity.domain.SavedViewScreen;
import tn.esprit.floorlight.identity.domain.SavedViews;

/** Vues enregistrées en SQL (JDBC) ; l'état est un objet JSON, passé et relu en texte. */
@Repository
class JdbcSavedViews implements SavedViews {

    private static final String COLUMNS = "id, user_id, screen, name, state::text AS state, created_at";

    private final JdbcClient jdbc;

    JdbcSavedViews(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public List<SavedView> findAll(UUID userId, SavedViewScreen screen) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM core.saved_views WHERE user_id = :userId AND screen = :screen"
                        + " ORDER BY created_at, id")
                .param("userId", userId)
                .param("screen", screen.name())
                .query((row, rowNumber) -> toView(row))
                .list();
    }

    @Override
    public List<SavedView> findAllOf(UUID userId) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM core.saved_views WHERE user_id = :userId"
                        + " ORDER BY screen, created_at, id")
                .param("userId", userId)
                .query((row, rowNumber) -> toView(row))
                .list();
    }

    @Override
    public int count(UUID userId, SavedViewScreen screen) {
        return jdbc.sql("SELECT count(*) FROM core.saved_views WHERE user_id = :userId AND screen = :screen")
                .param("userId", userId)
                .param("screen", screen.name())
                .query(Integer.class)
                .single();
    }

    @Override
    public boolean isNameTaken(UUID userId, SavedViewScreen screen, String name) {
        return jdbc.sql("SELECT EXISTS (SELECT 1 FROM core.saved_views"
                        + " WHERE user_id = :userId AND screen = :screen AND name = :name)")
                .param("userId", userId)
                .param("screen", screen.name())
                .param("name", name)
                .query(Boolean.class)
                .single();
    }

    @Override
    public void add(SavedView view) {
        jdbc.sql("INSERT INTO core.saved_views (id, user_id, screen, name, state, created_at)"
                        + " VALUES (:id, :userId, :screen, :name, CAST(:state AS jsonb), :createdAt)")
                .param("id", view.id())
                .param("userId", view.userId())
                .param("screen", view.screen().name())
                .param("name", view.name())
                .param("state", view.state())
                .param("createdAt", view.createdAt().atOffset(ZoneOffset.UTC))
                .update();
    }

    @Override
    public boolean delete(UUID viewId, UUID userId) {
        return jdbc.sql("DELETE FROM core.saved_views WHERE id = :id AND user_id = :userId")
                        .param("id", viewId)
                        .param("userId", userId)
                        .update()
                > 0;
    }

    @Override
    public void deleteAllOf(UUID userId) {
        jdbc.sql("DELETE FROM core.saved_views WHERE user_id = :userId")
                .param("userId", userId)
                .update();
    }

    private static SavedView toView(ResultSet row) throws SQLException {
        return new SavedView(
                row.getObject("id", UUID.class),
                row.getObject("user_id", UUID.class),
                SavedViewScreen.valueOf(row.getString("screen")),
                row.getString("name"),
                row.getString("state"),
                row.getObject("created_at", OffsetDateTime.class).toInstant());
    }
}

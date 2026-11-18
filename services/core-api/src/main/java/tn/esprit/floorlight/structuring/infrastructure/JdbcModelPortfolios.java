package tn.esprit.floorlight.structuring.infrastructure;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.structuring.domain.ModelPortfolio;
import tn.esprit.floorlight.structuring.domain.ModelPortfolios;

/** Les portefeuilles modèles et leurs lignes, en SQL. */
@Repository
class JdbcModelPortfolios implements ModelPortfolios {

    private static final int MAX_LISTED = 50;
    private static final String COLUMNS =
            "SELECT id, owner_id, name, description, reference_currency, is_published, created_at, published_at"
                    + " FROM core.model_portfolios";

    private final JdbcClient jdbc;

    JdbcModelPortfolios(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }

    @Override
    public void insert(ModelPortfolio model) {
        jdbc.sql("INSERT INTO core.model_portfolios (id, owner_id, name, description, reference_currency,"
                        + " is_published, created_at, published_at) VALUES (:id, :owner, :name, :description,"
                        + " :currency, :published, :createdAt, :publishedAt)")
                .param("id", model.id())
                .param("owner", model.ownerId())
                .param("name", model.name())
                .param("description", model.description())
                .param("currency", model.referenceCurrency())
                .param("published", model.isPublished())
                .param("createdAt", utc(model.createdAt()))
                .param(
                        "publishedAt",
                        model.publishedAt().map(JdbcModelPortfolios::utc).orElse(null))
                .update();
        for (ModelPortfolio.Line line : model.lines()) {
            jdbc.sql("INSERT INTO core.model_portfolio_lines (model_id, symbol, weight) VALUES (:id, :symbol, :weight)")
                    .param("id", model.id())
                    .param("symbol", line.symbol())
                    .param("weight", line.weight())
                    .update();
        }
    }

    @Override
    public void update(ModelPortfolio model) {
        jdbc.sql("UPDATE core.model_portfolios SET is_published = :published, published_at = :publishedAt"
                        + " WHERE id = :id")
                .param("id", model.id())
                .param("published", model.isPublished())
                .param(
                        "publishedAt",
                        model.publishedAt().map(JdbcModelPortfolios::utc).orElse(null))
                .update();
    }

    @Override
    public Optional<ModelPortfolio> find(UUID id) {
        return jdbc.sql(COLUMNS + " WHERE id = :id")
                .param("id", id)
                .query((row, rowNumber) -> header(row))
                .optional()
                .map(this::withLines);
    }

    @Override
    public List<ModelPortfolio> visible(Optional<UUID> ownerId) {
        return jdbc
                .sql(COLUMNS + " WHERE is_published OR owner_id = :owner ORDER BY created_at DESC LIMIT :limit")
                .param("owner", ownerId.orElse(null))
                .param("limit", MAX_LISTED)
                .query((row, rowNumber) -> header(row))
                .list()
                .stream()
                .map(this::withLines)
                .toList();
    }

    private ModelPortfolio withLines(ModelPortfolio header) {
        List<ModelPortfolio.Line> lines = jdbc.sql(
                        "SELECT symbol, weight FROM core.model_portfolio_lines WHERE model_id = :id ORDER BY weight DESC,"
                                + " symbol")
                .param("id", header.id())
                .query((row, rowNumber) ->
                        new ModelPortfolio.Line(row.getString("symbol"), row.getBigDecimal("weight")))
                .list();
        return new ModelPortfolio(
                header.id(),
                header.ownerId(),
                header.name(),
                header.description(),
                header.referenceCurrency(),
                lines,
                header.isPublished(),
                header.createdAt(),
                header.publishedAt());
    }

    private static ModelPortfolio header(java.sql.ResultSet row) throws java.sql.SQLException {
        Timestamp published = row.getTimestamp("published_at");
        return new ModelPortfolio(
                row.getObject("id", UUID.class),
                row.getObject("owner_id", UUID.class),
                row.getString("name"),
                row.getString("description"),
                row.getString("reference_currency"),
                List.of(),
                row.getBoolean("is_published"),
                row.getTimestamp("created_at").toInstant(),
                Optional.ofNullable(published).map(Timestamp::toInstant));
    }
}

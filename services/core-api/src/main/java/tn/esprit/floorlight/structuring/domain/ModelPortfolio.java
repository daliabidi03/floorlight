package tn.esprit.floorlight.structuring.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Un portefeuille modèle : des instruments du catalogue et leur part (EXT-145). Il ne détient rien :
 * il se mesure sur un nominal, et se publie pour inspirer, jamais pour passer un ordre.
 */
public record ModelPortfolio(
        UUID id,
        UUID ownerId,
        String name,
        String description,
        String referenceCurrency,
        List<Line> lines,
        boolean isPublished,
        Instant createdAt,
        Optional<Instant> publishedAt) {

    public ModelPortfolio {
        lines = List.copyOf(lines);
    }

    /** Un instrument et sa part : 0,25 = 25 %. */
    public record Line(String symbol, BigDecimal weight) {}

    public ModelPortfolio published(Instant at) {
        return new ModelPortfolio(
                id, ownerId, name, description, referenceCurrency, lines, true, createdAt, Optional.of(at));
    }

    public ModelPortfolio withdrawn() {
        return new ModelPortfolio(
                id, ownerId, name, description, referenceCurrency, lines, false, createdAt, Optional.empty());
    }
}

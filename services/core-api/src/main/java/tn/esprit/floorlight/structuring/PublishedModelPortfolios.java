package tn.esprit.floorlight.structuring;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Le dernier modèle de portefeuille publié (Command Center, EXT-243, B.6) : sa répartition, pour
 * l'aperçu en mosaïque de l'ingénierie de portefeuille. Seuls les publiés : ce que tout lecteur
 * de la structuration voit déjà.
 */
public interface PublishedModelPortfolios {

    Optional<PublishedModel> latest();

    record PublishedModel(UUID id, String name, String referenceCurrency, Instant publishedAt, List<ModelLine> lines) {
        public PublishedModel {
            lines = List.copyOf(lines);
        }
    }

    /** @param weight part du modèle, de 0 à 1 */
    record ModelLine(String symbol, BigDecimal weight) {}
}

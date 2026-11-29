package tn.esprit.floorlight.structuring.application;

import java.util.Comparator;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.structuring.PublishedModelPortfolios;
import tn.esprit.floorlight.structuring.domain.ModelPortfolio;

/** Le dernier modèle publié, parmi ceux que tout lecteur voit (EXT-243, B.6). */
@Component
class PublishedModelReader implements PublishedModelPortfolios {

    /** Un lecteur qui ne structure pas : seuls les modèles publiés lui sont rendus. */
    private static final UUID ANY_READER = new UUID(0, 0);

    private final ModelPortfolioService models;

    PublishedModelReader(ModelPortfolioService models) {
        this.models = models;
    }

    @Override
    public Optional<PublishedModel> latest() {
        return models.visible(ANY_READER, false).stream()
                .filter(model -> model.isPublished() && model.publishedAt().isPresent())
                .max(Comparator.comparing(model -> model.publishedAt().orElseThrow()))
                .map(PublishedModelReader::published);
    }

    private static PublishedModel published(ModelPortfolio model) {
        return new PublishedModel(
                model.id(),
                model.name(),
                model.referenceCurrency(),
                model.publishedAt().orElseThrow(),
                model.lines().stream()
                        .map(line -> new ModelLine(line.symbol(), line.weight()))
                        .toList());
    }
}

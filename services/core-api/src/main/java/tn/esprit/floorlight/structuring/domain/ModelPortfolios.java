package tn.esprit.floorlight.structuring.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Les portefeuilles modèles enregistrés. */
public interface ModelPortfolios {

    void insert(ModelPortfolio model);

    void update(ModelPortfolio model);

    Optional<ModelPortfolio> find(UUID id);

    /** Les publiés, plus ceux de l'auteur s'il est donné ; du plus récent au plus ancien. */
    List<ModelPortfolio> visible(Optional<UUID> ownerId);
}

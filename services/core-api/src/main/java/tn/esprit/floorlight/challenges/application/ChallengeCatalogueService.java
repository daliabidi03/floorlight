package tn.esprit.floorlight.challenges.application;

import java.util.Arrays;
import java.util.List;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.challenges.ChallengeCatalogue;
import tn.esprit.floorlight.challenges.domain.Challenge;

/** Le catalogue des défis livré avec l'application (ADR-026 D5), pour les autres modules. */
@Component
class ChallengeCatalogueService implements ChallengeCatalogue {

    @Override
    public List<CatalogueChallenge> challenges() {
        return Arrays.stream(Challenge.values())
                .map(challenge -> new CatalogueChallenge(challenge.name(), challenge.title(), challenge.badgeName()))
                .toList();
    }
}

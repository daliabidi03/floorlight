package tn.esprit.floorlight.learning.domain;

import java.util.UUID;

/** Lit ce que l'élève a fait dans le simulateur, pour corriger un exercice (FOR-03). */
public interface LearnerActivitySource {

    LearnerActivity activityOf(UUID userId);
}

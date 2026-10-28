package tn.esprit.floorlight.learning.domain;

import java.util.List;

/** Termes du glossaire enregistrés. */
public interface GlossaryTerms {

    List<GlossaryTerm> findAll();
}

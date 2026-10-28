package tn.esprit.floorlight.learning.infrastructure;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.floorlight.learning.domain.GlossaryTerm;
import tn.esprit.floorlight.learning.domain.GlossaryTerms;

/** Implémentation du port {@link GlossaryTerms} par Spring Data JPA. */
public interface SpringDataGlossaryTerms extends JpaRepository<GlossaryTerm, String>, GlossaryTerms {}

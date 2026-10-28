package tn.esprit.floorlight.learning.application;

import java.text.Collator;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.learning.domain.GlossaryTerm;
import tn.esprit.floorlight.learning.domain.GlossaryTerms;

/** Lecture du glossaire central (EXT-08), dans l'ordre alphabétique français (accents compris). */
@Service
public class GlossaryQueries {

    private final GlossaryTerms terms;

    GlossaryQueries(GlossaryTerms terms) {
        this.terms = terms;
    }

    @Transactional(readOnly = true)
    public List<GlossaryTerm> allTerms() {
        Collator french = Collator.getInstance(Locale.FRENCH);
        return terms.findAll().stream()
                .sorted(Comparator.comparing(GlossaryTerm::term, french))
                .toList();
    }
}

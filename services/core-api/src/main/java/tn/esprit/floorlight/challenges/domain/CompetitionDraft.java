package tn.esprit.floorlight.challenges.domain;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Set;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Ce qu'un formateur écrit pour un concours : textes, dates, capital et devise de chaque
 * portefeuille dédié. Vérifié ici, une seule fois (refus expliqué).
 */
public record CompetitionDraft(
        String title,
        String description,
        String rules,
        Instant startsAt,
        Instant endsAt,
        BigDecimal initialCapital,
        String referenceCurrency) {

    private static final Set<String> CURRENCIES = Set.of("USD", "EUR", "GBP", "JPY", "CHF", "TND");

    public CompetitionDraft {
        title = text(title, CompetitionRules.MAX_TITLE_LENGTH, "Le titre");
        description = text(description, CompetitionRules.MAX_DESCRIPTION_LENGTH, "La description");
        rules = text(rules, CompetitionRules.MAX_RULES_LENGTH, "Le règlement");
        if (startsAt == null || endsAt == null) {
            throw invalid("COMPETITION_DATES_INVALID", "Le concours commence avant de finir.");
        }
        // À la seconde : la base garde la date telle qu'écrite (elle arrondirait les nanosecondes)
        startsAt = startsAt.truncatedTo(ChronoUnit.SECONDS);
        endsAt = endsAt.truncatedTo(ChronoUnit.SECONDS);
        if (!startsAt.isBefore(endsAt)) {
            throw invalid("COMPETITION_DATES_INVALID", "Le concours commence avant de finir.");
        }
        Duration duration = Duration.between(startsAt, endsAt);
        if (duration.compareTo(CompetitionRules.MIN_DURATION) < 0
                || duration.compareTo(CompetitionRules.MAX_DURATION) > 0) {
            throw invalid("COMPETITION_DURATION_INVALID", "Un concours dure d'une heure à un an.");
        }
        if (initialCapital == null
                || initialCapital.compareTo(CompetitionRules.MIN_CAPITAL) < 0
                || initialCapital.compareTo(CompetitionRules.MAX_CAPITAL) > 0) {
            throw invalid("COMPETITION_CAPITAL_INVALID", "Le capital va de 100 à 1 000 000 000.");
        }
        if (!CURRENCIES.contains(referenceCurrency)) {
            throw invalid("COMPETITION_CURRENCY_INVALID", "Devise : USD, EUR, GBP, JPY, CHF ou TND.");
        }
    }

    /** Un nouveau concours ne commence pas dans le passé : les inscrits doivent pouvoir trader. */
    public void requireFutureEnd(Instant now) {
        if (!endsAt.isAfter(now)) {
            throw invalid("COMPETITION_ALREADY_OVER", "La fin du concours est déjà passée.");
        }
    }

    private static String text(String value, int maxLength, String label) {
        String trimmed = value == null ? "" : value.strip();
        if (trimmed.isEmpty() || trimmed.length() > maxLength) {
            throw invalid("COMPETITION_TEXT_INVALID", label + " compte de 1 à " + maxLength + " caractères.");
        }
        return trimmed;
    }

    private static BusinessException invalid(String code, String detail) {
        return new BusinessException(Kind.INVALID_REQUEST, code, detail);
    }
}

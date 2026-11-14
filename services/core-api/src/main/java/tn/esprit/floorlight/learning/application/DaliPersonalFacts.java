package tn.esprit.floorlight.learning.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.learning.domain.DaliEngine.Passage;
import tn.esprit.floorlight.learning.domain.DaliReading.PersonalTopic;
import tn.esprit.floorlight.learning.domain.LearningProgress;
import tn.esprit.floorlight.learning.domain.LearningProgress.CourseProgress;
import tn.esprit.floorlight.portfolio.OwnerPortfolioValues;
import tn.esprit.floorlight.portfolio.OwnerPortfolioValues.OwnedPortfolioValue;

/**
 * Les données propres au compte qui demande (EXT-103) : ses portefeuilles, sa progression dans
 * l'Académie. Lues à l'instant pour ce compte seul, et seulement si sa permission les ouvre ; elles
 * ne partent jamais vers un modèle de langue (ADR-074).
 */
@Component
class DaliPersonalFacts {

    static final String PORTFOLIOS_ID = "data:portfolios";
    static final String LEARNING_ID = "data:learning-progress";
    private static final String PORTFOLIO_PERMISSION = "portfolio:manage";
    private static final String LEARNING_PERMISSION = "academy:learn";
    private static final String SOURCE = "Vos données, lues à l'instant";
    private static final int MAX_PORTFOLIOS = 3;
    private static final int PERCENT_SCALE = 4;
    private static final Locale FRENCH = Locale.FRANCE;

    private final OwnerPortfolioValues portfolios;
    private final LearningProgressQueries learning;

    DaliPersonalFacts(OwnerPortfolioValues portfolios, LearningProgressQueries learning) {
        this.portfolios = portfolios;
        this.learning = learning;
    }

    /** Les faits demandés, ou rien si la permission du compte ne les ouvre pas. */
    Optional<Passage> about(PersonalTopic topic, UUID userId, Set<String> permissions) {
        return switch (topic) {
            case PORTFOLIOS ->
                permissions.contains(PORTFOLIO_PERMISSION) ? Optional.of(portfoliosOf(userId)) : Optional.empty();
            case LEARNING ->
                permissions.contains(LEARNING_PERMISSION) ? Optional.of(learningOf(userId)) : Optional.empty();
            case NONE -> Optional.empty();
        };
    }

    private Passage portfoliosOf(UUID userId) {
        List<OwnedPortfolioValue> owned = portfolios.valuesOf(userId).stream()
                .sorted(Comparator.comparing((OwnedPortfolioValue value) -> !value.isPersonal()))
                .toList();
        String text = owned.isEmpty()
                ? "Vous n'avez pas encore de portefeuille. Ouvrez-en un dans « Portefeuilles »."
                : owned.stream()
                        .limit(MAX_PORTFOLIOS)
                        .map(DaliPersonalFacts::lineOf)
                        .collect(Collectors.joining(" "));
        return new Passage(
                PORTFOLIOS_ID, "DATA", "Vos portefeuilles", text, "/portfolios", SOURCE, PORTFOLIO_PERMISSION);
    }

    /** « « Croissance » : 10 250,00 USD, dont 2 000,00 USD de liquidités ; +250,00 USD (+2,50 %) depuis le début. » */
    static String lineOf(OwnedPortfolioValue value) {
        String currency = value.referenceCurrency();
        BigDecimal ratio = value.initialCapital().signum() == 0
                ? BigDecimal.ZERO
                : value.profitSinceStart().divide(value.initialCapital(), PERCENT_SCALE, RoundingMode.HALF_EVEN);
        return "« " + value.name() + " » : " + money(value.totalValue(), currency) + ", dont "
                + money(value.cash(), currency) + " de liquidités ; "
                + signed(money(value.profitSinceStart(), currency), value.profitSinceStart())
                + " (" + percent(ratio) + ") depuis le début.";
    }

    private Passage learningOf(UUID userId) {
        LearningProgress progress = learning.progress(userId);
        long read =
                progress.courses().stream().mapToLong(CourseProgress::readCount).sum();
        long total = progress.courses().stream()
                .mapToLong(course -> course.lessons().size())
                .sum();
        String text = "Leçons lues : " + read + " sur " + total + ". Compétences acquises : "
                + progress.skills().size() + ".";
        return new Passage(
                LEARNING_ID, "DATA", "Votre progression", text, "/academy/progress", SOURCE, LEARNING_PERMISSION);
    }

    static String money(BigDecimal amount, String currency) {
        NumberFormat format = NumberFormat.getNumberInstance(FRENCH);
        format.setMinimumFractionDigits(2);
        format.setMaximumFractionDigits(2);
        return format.format(amount.setScale(2, RoundingMode.HALF_EVEN)) + " " + currency;
    }

    private static String signed(String text, BigDecimal amount) {
        return amount.signum() > 0 ? "+" + text : text;
    }

    static String percent(BigDecimal ratio) {
        NumberFormat format = NumberFormat.getPercentInstance(FRENCH);
        format.setMinimumFractionDigits(2);
        format.setMaximumFractionDigits(2);
        String text = format.format(ratio);
        return ratio.signum() > 0 ? "+" + text : text;
    }
}

package tn.esprit.floorlight.learning.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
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
import tn.esprit.floorlight.portfolio.OwnerPortfolioValues.PortfolioMove;
import tn.esprit.floorlight.portfolio.OwnerPortfolioValues.PositionMove;
import tn.esprit.floorlight.portfolio.OwnerPositions;
import tn.esprit.floorlight.trading.OwnerTrading;
import tn.esprit.floorlight.trading.OwnerTrading.OrderSummary;

/**
 * Les données propres au compte qui demande (EXT-103) : ses portefeuilles, ses ordres en attente
 * (ADR-078), sa progression dans l'Académie. Lues à l'instant pour ce compte seul, et seulement si sa permission les ouvre ; elles
 * ne partent jamais vers un modèle de langue (ADR-074).
 */
@Component
class DaliPersonalFacts {

    static final String PORTFOLIOS_ID = "data:portfolios";
    static final String MOVES_ID = "data:portfolio-moves";
    static final String LEARNING_ID = "data:learning-progress";
    static final String ORDERS_ID = "data:pending-orders";
    private static final String ORDER_PERMISSION = "order:place";
    private static final int MAX_ORDERS = 5;
    private static final Set<String> WAITING = Set.of("PENDING", "PARTIALLY_FILLED");
    private static final Map<String, String> WAIT_REASONS = Map.of(
            "MARKET_CLOSED", "le marché est fermé",
            "STOP_NOT_TRIGGERED", "le seuil du stop n'est pas atteint",
            "LIMIT_NOT_REACHED", "le prix limite n'est pas atteint");
    private static final Map<String, String> ORDER_TYPES = Map.of(
            "MARKET", "au marché",
            "LIMIT", "à cours limité",
            "STOP", "stop",
            "STOP_LIMIT", "stop-limite");
    private static final String PORTFOLIO_PERMISSION = "portfolio:manage";
    private static final String LEARNING_PERMISSION = "academy:learn";
    private static final String SOURCE = "Vos données, lues à l'instant";
    private static final int MAX_PORTFOLIOS = 3;
    private static final int MAX_MOVES = 3;
    private static final int PERCENT_SCALE = 4;
    private static final Locale FRENCH = Locale.FRANCE;

    private final OwnerPortfolioValues portfolios;
    private final LearningProgressQueries learning;
    private final OwnerPositions positions;
    private final OwnerTrading trading;

    DaliPersonalFacts(
            OwnerPortfolioValues portfolios,
            LearningProgressQueries learning,
            OwnerPositions positions,
            OwnerTrading trading) {
        this.portfolios = portfolios;
        this.learning = learning;
        this.positions = positions;
        this.trading = trading;
    }

    /** Les faits demandés, ou rien si la permission du compte ne les ouvre pas. */
    Optional<Passage> about(PersonalTopic topic, UUID userId, Set<String> permissions) {
        return switch (topic) {
            case PORTFOLIOS ->
                permissions.contains(PORTFOLIO_PERMISSION) ? Optional.of(portfoliosOf(userId)) : Optional.empty();
            case PORTFOLIO_MOVES ->
                permissions.contains(PORTFOLIO_PERMISSION) ? Optional.of(movesOf(userId)) : Optional.empty();
            case LEARNING ->
                permissions.contains(LEARNING_PERMISSION) ? Optional.of(learningOf(userId)) : Optional.empty();
            case ORDERS -> permissions.contains(ORDER_PERMISSION) ? Optional.of(ordersOf(userId)) : Optional.empty();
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

    private Passage movesOf(UUID userId) {
        List<PortfolioMove> moves = portfolios.movesOf(userId).stream()
                .sorted(Comparator.comparing((PortfolioMove move) -> !move.isPersonal()))
                .toList();
        String text = moves.isEmpty()
                ? "Vous n'avez pas encore de portefeuille. Ouvrez-en un dans « Portefeuilles »."
                : moves.stream()
                        .limit(MAX_PORTFOLIOS)
                        .map(DaliPersonalFacts::moveLineOf)
                        .collect(Collectors.joining(" "));
        return new Passage(
                MOVES_ID,
                "DATA",
                "Ce qui a fait bouger vos portefeuilles",
                text,
                "/portfolios",
                SOURCE,
                PORTFOLIO_PERMISSION);
    }

    /**
     * « « Croissance » : -120,00 USD depuis la clôture précédente. En baisse : KO (-90,00 USD), … » ;
     * une position sans cours est dite, jamais devinée.
     */
    static String moveLineOf(PortfolioMove move) {
        String name = "« " + move.name() + " » : ";
        if (move.positions().isEmpty()) {
            return name
                    + (move.unknownSymbols().isEmpty()
                            ? "aucune position ouverte, donc rien ne bouge avec les marchés."
                            : "je ne sais pas ce qui l'a fait bouger, il me manque les cours de "
                                    + String.join(", ", move.unknownSymbols()) + ".");
        }
        BigDecimal total =
                move.positions().stream().map(PositionMove::dayChange).reduce(BigDecimal.ZERO, BigDecimal::add);
        String falling = move.positions().stream()
                .filter(position -> position.dayChange().signum() < 0)
                .sorted(Comparator.comparing(PositionMove::dayChange))
                .limit(MAX_MOVES)
                .map(position -> position.symbol() + " (" + money(position.dayChange(), move.currency()) + ")")
                .collect(Collectors.joining(", "));
        String unknown = move.unknownSymbols().isEmpty()
                ? ""
                : " Sans cours récent, non comptés : " + String.join(", ", move.unknownSymbols()) + ".";
        return name + signed(money(total, move.currency()), total)
                + " sur vos positions actuelles depuis la clôture précédente. "
                + (falling.isEmpty() ? "Aucune position n'est en baisse." : "En baisse : " + falling + ".")
                + unknown;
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

    /** « 2 ordres en attente : achat de 10 KO, ordre à cours limité à 60 (en attente : le marché est fermé) ; … » */
    private Passage ordersOf(UUID userId) {
        List<OrderSummary> waiting = trading.ordersOf(positions.portfolioIdsOf(userId)).stream()
                .filter(order -> WAITING.contains(order.status()))
                .sorted(Comparator.comparing(OrderSummary::createdAt).reversed())
                .toList();
        String text = waiting.isEmpty()
                ? "Vous n'avez aucun ordre en attente."
                : waiting.size() + (waiting.size() > 1 ? " ordres en attente : " : " ordre en attente : ")
                        + waiting.stream()
                                .limit(MAX_ORDERS)
                                .map(DaliPersonalFacts::orderLineOf)
                                .collect(Collectors.joining(" ; "))
                        + ".";
        return new Passage(ORDERS_ID, "DATA", "Vos ordres en attente", text, "/trade", SOURCE, ORDER_PERMISSION);
    }

    static String orderLineOf(OrderSummary order) {
        String side = "BUY".equals(order.side()) ? "achat" : "vente";
        String limit = order.limitPrice() == null ? "" : " à " + number(order.limitPrice());
        String reason = order.waitReason() == null
                ? ""
                : " (en attente : " + WAIT_REASONS.getOrDefault(order.waitReason(), order.waitReason()) + ")";
        return side + " de " + number(order.quantity()) + " " + order.symbol() + ", ordre "
                + ORDER_TYPES.getOrDefault(order.type(), order.type()) + limit + reason;
    }

    private static String number(BigDecimal value) {
        NumberFormat format = NumberFormat.getNumberInstance(FRENCH);
        format.setMaximumFractionDigits(4);
        return format.format(value);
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

package tn.esprit.floorlight.learning.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import tn.esprit.floorlight.learning.domain.LearnerActivity.OrderFact;
import tn.esprit.floorlight.learning.domain.LearnerActivity.PositionFact;
import tn.esprit.floorlight.learning.domain.LearnerActivity.ProtectionFact;
import tn.esprit.floorlight.shared.NumberText;

/**
 * Correction automatique d'un exercice (FOR-03, ADR-023 D11) sur l'état réel du compte de l'élève :
 * réussi ou non, et une explication qui dit ce qui a été trouvé et, sinon, ce qu'il reste à faire.
 */
public final class ExerciseGrader {

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);
    private static final int RATIO_SCALE = 6;
    private static final String MARKET_CLOSED = "MARKET_CLOSED";
    private static final String LIMIT_NOT_REACHED = "LIMIT_NOT_REACHED";
    private static final Map<String, String> ASSET_CLASS_NAMES = Map.of(
            "EQUITY", "une action",
            "BOND", "une obligation",
            "COMMODITY", "une matière première",
            "FOREX", "une paire de devises",
            "INDEX", "un indice");

    private ExerciseGrader() {}

    public static ExerciseResult grade(Exercise exercise, LearnerActivity activity) {
        return switch (exercise.check()) {
            case MARKET_BUY_FILLED -> marketBuy(activity);
            case LIMIT_BUY_WAITING -> limitBuyWaiting(activity, exercise.parameter("minDistancePercent"));
            case PARTIAL_SALE -> partialSale(activity);
            case STOP_LOSS_BETWEEN ->
                stopLossBetween(activity, exercise.parameter("minPercent"), exercise.parameter("maxPercent"));
            case REWARD_TO_RISK -> rewardToRisk(activity, exercise.parameter("minRatio"));
            case TRAILING_STOP_BETWEEN ->
                trailingStopBetween(activity, exercise.parameter("minPercent"), exercise.parameter("maxPercent"));
            case ASSET_CLASSES_IN_ONE_PORTFOLIO ->
                assetClasses(activity, exercise.parameter("count").intValue());
            case HOLD_ASSET_CLASS ->
                holdAssetClass(activity, exercise.assetClass().name());
        };
    }

    private static ExerciseResult marketBuy(LearnerActivity activity) {
        List<OrderFact> marketBuys = activity.orders().stream()
                .filter(order -> "BUY".equals(order.side()) && "MARKET".equals(order.type()))
                .toList();
        Optional<OrderFact> executed =
                marketBuys.stream().filter(OrderFact::isExecuted).findFirst();
        if (executed.isPresent()) {
            OrderFact order = executed.get();
            return passed("Réussi : votre achat au marché de " + NumberText.compact(order.filledQuantity()) + " "
                    + order.symbol() + " a été exécuté tout de suite, au meilleur prix disponible.");
        }
        Optional<OrderFact> waiting = marketBuys.stream()
                .filter(order -> order.isWaiting() && MARKET_CLOSED.equals(order.waitReason()))
                .findFirst();
        if (waiting.isPresent()) {
            return failed("Votre achat au marché sur " + waiting.get().symbol()
                    + " attend l'ouverture de sa bourse : vérifiez de nouveau après l'ouverture.");
        }
        return failed("Aucun achat au marché exécuté pour l'instant : depuis l'écran Trader, achetez au moins une"
                + " unité d'un instrument avec le type « Au marché ».");
    }

    private static ExerciseResult limitBuyWaiting(LearnerActivity activity, BigDecimal minDistancePercent) {
        List<OrderFact> limitBuys = activity.orders().stream()
                .filter(order -> "BUY".equals(order.side()) && "LIMIT".equals(order.type()))
                .toList();
        List<OrderFact> waitingForPrice = limitBuys.stream()
                .filter(order -> order.isWaiting() && LIMIT_NOT_REACHED.equals(order.waitReason()))
                .toList();
        Optional<OrderFact> farEnough = waitingForPrice.stream()
                .filter(order -> distanceBelow(order, activity)
                        .map(distance -> distance.compareTo(minDistancePercent) >= 0)
                        .orElse(true))
                .findFirst();
        if (farEnough.isPresent()) {
            OrderFact order = farEnough.get();
            String distance = distanceBelow(order, activity)
                    .map(value -> ", " + NumberText.of(value.setScale(1, RoundingMode.HALF_EVEN))
                            + " % sous le dernier cours")
                    .orElse("");
            return passed("Réussi : votre ordre d'achat sur " + order.symbol() + " est limité à "
                    + NumberText.compact(order.limitPrice()) + distance
                    + ". Il attend que le prix descende : vous maîtrisez le prix, pas le moment.");
        }
        if (!waitingForPrice.isEmpty()) {
            return failed("Votre ordre d'achat limité sur "
                    + waitingForPrice.getFirst().symbol()
                    + " est trop près du dernier cours : placez la limite au moins "
                    + NumberText.compact(minDistancePercent) + " % plus bas.");
        }
        Optional<OrderFact> closed = limitBuys.stream()
                .filter(order -> order.isWaiting() && MARKET_CLOSED.equals(order.waitReason()))
                .findFirst();
        if (closed.isPresent()) {
            return failed("Votre ordre d'achat limité sur " + closed.get().symbol()
                    + " attend l'ouverture de sa bourse : vérifiez de nouveau après l'ouverture, quand le prix"
                    + " pourra être comparé à votre limite.");
        }
        if (limitBuys.stream().anyMatch(OrderFact::isExecuted)) {
            return failed("Votre ordre limité s'est exécuté tout de suite : sa limite était au-dessus du prix vendeur."
                    + " Recommencez avec une limite plus basse que le dernier cours.");
        }
        return failed("Aucun ordre d'achat à cours limité en attente : depuis l'écran Trader, choisissez le type"
                + " « À cours limité » et une limite au moins " + NumberText.compact(minDistancePercent)
                + " % sous le dernier cours.");
    }

    /** Distance de la limite sous le dernier cours, en pour cent, si le cours est connu. */
    private static Optional<BigDecimal> distanceBelow(OrderFact order, LearnerActivity activity) {
        BigDecimal last = activity.lastPrices().get(order.symbol());
        if (last == null || last.signum() <= 0 || order.limitPrice() == null) {
            return Optional.empty();
        }
        return Optional.of(last.subtract(order.limitPrice())
                .divide(last, RATIO_SCALE, RoundingMode.HALF_EVEN)
                .multiply(HUNDRED));
    }

    private static ExerciseResult partialSale(LearnerActivity activity) {
        List<OrderFact> sales = activity.orders().stream()
                .filter(order -> "SELL".equals(order.side()) && order.isExecuted())
                .toList();
        Optional<OrderFact> partial = sales.stream()
                .filter(order ->
                        activity.position(order.portfolioId(), order.symbol()).isPresent())
                .findFirst();
        if (partial.isPresent()) {
            OrderFact order = partial.get();
            BigDecimal remaining = activity.position(order.portfolioId(), order.symbol())
                    .orElseThrow()
                    .quantity();
            return passed(
                    "Réussi : vous avez vendu " + NumberText.compact(order.filledQuantity()) + " " + order.symbol()
                            + " et en gardez " + NumberText.compact(remaining)
                            + " : la part vendue a un gain réalisé, le reste un gain latent.");
        }
        if (!sales.isEmpty()) {
            return failed("Vous avez vendu toute la position "
                    + sales.getFirst().symbol() + " : pour cet exercice, vendez seulement une partie d'une position.");
        }
        return failed("Aucune vente pour l'instant : depuis un portefeuille, vendez une partie (pas tout) d'une"
                + " position ouverte.");
    }

    private record ProtectedPosition(ProtectionFact protection, PositionFact position) {}

    private static List<ProtectedPosition> protectedPositions(LearnerActivity activity) {
        return activity.protections().stream()
                .flatMap(protection -> activity.position(protection.portfolioId(), protection.symbol()).stream()
                        .map(position -> new ProtectedPosition(protection, position)))
                .toList();
    }

    /** Distance d'un prix sous le prix moyen d'achat, en pour cent. */
    private static BigDecimal percentBelow(BigDecimal price, BigDecimal averagePrice) {
        return averagePrice
                .subtract(price)
                .divide(averagePrice, RATIO_SCALE, RoundingMode.HALF_EVEN)
                .multiply(HUNDRED);
    }

    private static ExerciseResult stopLossBetween(
            LearnerActivity activity, BigDecimal minPercent, BigDecimal maxPercent) {
        List<ProtectedPosition> withStop = protectedPositions(activity).stream()
                .filter(item -> item.protection().stopLossPrice() != null)
                .toList();
        if (withStop.isEmpty()) {
            return failed("Aucun stop-loss en place : depuis un portefeuille, protégez une position avec un stop-loss"
                    + " entre " + percentRange(minPercent, maxPercent) + " sous son prix moyen d'achat.");
        }
        Optional<ProtectedPosition> inRange = withStop.stream()
                .filter(item -> isBetween(
                        percentBelow(
                                item.protection().stopLossPrice(),
                                item.position().averagePrice()),
                        minPercent,
                        maxPercent))
                .findFirst();
        if (inRange.isPresent()) {
            ProtectedPosition item = inRange.get();
            return passed("Réussi : le stop-loss de " + item.position().symbol() + " est à "
                    + NumberText.compact(item.protection().stopLossPrice()) + ", soit "
                    + percentText(percentBelow(
                            item.protection().stopLossPrice(), item.position().averagePrice()))
                    + " sous votre prix moyen d'achat ("
                    + NumberText.compact(item.position().averagePrice())
                    + ") : une perte limitée, décidée à l'avance.");
        }
        ProtectedPosition first = withStop.getFirst();
        return failed("Le stop-loss de " + first.position().symbol() + " est à "
                + percentText(percentBelow(
                        first.protection().stopLossPrice(), first.position().averagePrice()))
                + " sous votre prix moyen d'achat : placez-le entre " + percentRange(minPercent, maxPercent)
                + " sous ce prix.");
    }

    private static ExerciseResult rewardToRisk(LearnerActivity activity, BigDecimal minRatio) {
        List<ProtectedPosition> withBoth = protectedPositions(activity).stream()
                .filter(item -> item.protection().stopLossPrice() != null
                        && item.protection().takeProfitPrice() != null)
                .toList();
        if (withBoth.isEmpty()) {
            return failed("Aucune position n'a à la fois un stop-loss et un take-profit : posez les deux sur une même"
                    + " position, l'objectif au moins " + NumberText.compact(minRatio)
                    + " fois plus loin que le stop.");
        }
        Optional<ProtectedPosition> good = withBoth.stream()
                .filter(item -> rewardToRiskOf(item)
                        .map(ratio -> ratio.compareTo(minRatio) >= 0)
                        .orElse(false))
                .findFirst();
        ProtectedPosition shown = good.orElse(withBoth.getFirst());
        String ratio = rewardToRiskOf(shown)
                .map(value -> NumberText.of(value.setScale(1, RoundingMode.HALF_EVEN)))
                .orElse("—");
        if (good.isPresent()) {
            return passed("Réussi : sur " + shown.position().symbol() + ", l'objectif est " + ratio
                    + " fois plus loin que le stop-loss : un gain visé qui paie le risque pris.");
        }
        return failed("Sur " + shown.position().symbol() + ", l'objectif n'est que " + ratio
                + " fois plus loin que le stop-loss : visez au moins " + NumberText.compact(minRatio) + " fois.");
    }

    private static Optional<BigDecimal> rewardToRiskOf(ProtectedPosition item) {
        BigDecimal average = item.position().averagePrice();
        BigDecimal risk = average.subtract(item.protection().stopLossPrice());
        BigDecimal reward = item.protection().takeProfitPrice().subtract(average);
        if (risk.signum() <= 0) {
            return Optional.empty();
        }
        return Optional.of(reward.divide(risk, RATIO_SCALE, RoundingMode.HALF_EVEN));
    }

    private static ExerciseResult trailingStopBetween(
            LearnerActivity activity, BigDecimal minPercent, BigDecimal maxPercent) {
        List<ProtectionFact> trailing = activity.protections().stream()
                .filter(protection -> protection.trailingPercent() != null)
                .toList();
        Optional<ProtectionFact> inRange = trailing.stream()
                .filter(protection -> isBetween(protection.trailingPercent().multiply(HUNDRED), minPercent, maxPercent))
                .findFirst();
        if (inRange.isPresent()) {
            return passed("Réussi : un stop suiveur à "
                    + percentText(inRange.get().trailingPercent().multiply(HUNDRED)) + " protège "
                    + inRange.get().symbol() + " : il monte avec le plus haut et ne redescend jamais.");
        }
        if (!trailing.isEmpty()) {
            return failed("Votre stop suiveur sur " + trailing.getFirst().symbol() + " est à "
                    + percentText(trailing.getFirst().trailingPercent().multiply(HUNDRED)) + " : choisissez entre "
                    + percentRange(minPercent, maxPercent) + ".");
        }
        return failed("Aucun stop suiveur en place : depuis un portefeuille, protégez une position avec un stop"
                + " suiveur entre " + percentRange(minPercent, maxPercent) + ".");
    }

    private static ExerciseResult assetClasses(LearnerActivity activity, int count) {
        Map<UUID, Set<String>> classesByPortfolio = activity.positions().stream()
                .collect(Collectors.groupingBy(
                        PositionFact::portfolioId, Collectors.mapping(PositionFact::assetClass, Collectors.toSet())));
        Optional<Set<String>> best = classesByPortfolio.values().stream().max(Comparator.comparingInt(Set::size));
        int found = best.map(Set::size).orElse(0);
        if (found >= count) {
            return passed("Réussi : un de vos portefeuilles mêle " + found
                    + " classes d'actifs. Leurs variations se compensent en partie : le risque baisse.");
        }
        return failed("Votre portefeuille le plus varié compte " + found + " classe" + (found > 1 ? "s" : "")
                + " d'actifs : ajoutez-en jusqu'à " + count + " dans un même portefeuille (actions, obligations,"
                + " matières premières, devises).");
    }

    private static ExerciseResult holdAssetClass(LearnerActivity activity, String assetClass) {
        String name = ASSET_CLASS_NAMES.getOrDefault(assetClass, assetClass);
        Optional<PositionFact> held = activity.positions().stream()
                .filter(position -> assetClass.equals(position.assetClass()))
                .findFirst();
        if (held.isPresent()) {
            return passed("Réussi : vous détenez " + name + ", " + held.get().symbol() + " ("
                    + NumberText.compact(held.get().quantity()) + ").");
        }
        Optional<OrderFact> waiting = activity.orders().stream()
                .filter(order -> order.isWaiting() && "BUY".equals(order.side()))
                .findFirst();
        String hint = waiting.map(order -> " Un ordre d'achat sur " + order.symbol() + " attend encore son exécution.")
                .orElse("");
        return failed("Vous ne détenez pas encore " + name + " : achetez-en depuis l'écran Marchés ou Trader." + hint);
    }

    private static boolean isBetween(BigDecimal value, BigDecimal min, BigDecimal max) {
        return value.compareTo(min) >= 0 && value.compareTo(max) <= 0;
    }

    private static String percentText(BigDecimal percent) {
        return NumberText.of(percent.setScale(1, RoundingMode.HALF_EVEN)) + " %";
    }

    private static String percentRange(BigDecimal min, BigDecimal max) {
        return NumberText.compact(min) + " % et " + NumberText.compact(max) + " %";
    }

    private static ExerciseResult passed(String explanation) {
        return new ExerciseResult(true, explanation);
    }

    private static ExerciseResult failed(String explanation) {
        return new ExerciseResult(false, explanation);
    }
}

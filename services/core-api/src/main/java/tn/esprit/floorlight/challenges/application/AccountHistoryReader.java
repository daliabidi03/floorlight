package tn.esprit.floorlight.challenges.application;

import java.time.Instant;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.BinaryOperator;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.challenges.domain.AccountHistory;
import tn.esprit.floorlight.challenges.domain.Challenge;
import tn.esprit.floorlight.challenges.domain.CompetitionEntries;
import tn.esprit.floorlight.challenges.domain.CompetitionEntry;
import tn.esprit.floorlight.challenges.domain.Competitions;
import tn.esprit.floorlight.challenges.domain.Measure;
import tn.esprit.floorlight.learning.LearnerMilestones;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.portfolio.OwnerPositions;
import tn.esprit.floorlight.trading.OwnerTrading;
import tn.esprit.floorlight.trading.OwnerTrading.OrderSummary;

/**
 * L'historique daté d'un compte pour ses défis (ADR-026 D5), lu par les API publiques des modules :
 * ordres et protections de tous ses portefeuilles, concours compris, leçons et quiz, inscriptions.
 */
@Component
class AccountHistoryReader {

    /** Les classes d'actifs négociables ; un indice se suit mais ne s'achète pas (ADR-009). */
    private static final Set<String> TRADABLE_CLASSES = Set.of("EQUITY", "BOND", "COMMODITY", "FOREX");

    private static final String BUY = "BUY";

    private final OwnerPositions positions;
    private final OwnerTrading trading;
    private final InstrumentCatalogue catalogue;
    private final LearnerMilestones learning;
    private final CompetitionEntries entries;
    private final Competitions competitions;

    AccountHistoryReader(
            OwnerPositions positions,
            OwnerTrading trading,
            InstrumentCatalogue catalogue,
            LearnerMilestones learning,
            CompetitionEntries entries,
            Competitions competitions) {
        this.positions = positions;
        this.trading = trading;
        this.catalogue = catalogue;
        this.learning = learning;
        this.entries = entries;
        this.competitions = competitions;
    }

    @Transactional(readOnly = true)
    public AccountHistory historyOf(UUID userId) {
        List<UUID> portfolioIds = positions.portfolioIdsOf(userId);
        List<OrderSummary> executed = trading.ordersOf(portfolioIds).stream()
                .filter(order -> order.filledQuantity().signum() > 0)
                .toList();
        LearnerMilestones.Milestones milestones = learning.of(userId);
        List<CompetitionEntry> myEntries = entries.findByUser(userId);
        Map<Measure, List<Instant>> events = new EnumMap<>(Measure.class);
        events.put(
                Measure.EXECUTED_ORDERS,
                executed.stream().map(OrderSummary::updatedAt).toList());
        events.put(Measure.ASSET_CLASSES_BOUGHT, firstBuyOfEachClass(executed));
        events.put(
                Measure.STOPS_SET,
                trading.protectionsSetOf(portfolioIds).stream()
                        .filter(OwnerTrading.ProtectionRecord::hasStop)
                        .map(OwnerTrading.ProtectionRecord::setAt)
                        .toList());
        events.put(Measure.LESSONS_READ, milestones.lessonsRead());
        events.put(Measure.LESSON_QUIZZES_PASSED, milestones.lessonQuizzesPassed());
        events.put(Measure.EVALUATIONS_PASSED, milestones.evaluationsPassed());
        events.put(
                Measure.COMPETITIONS_JOINED,
                myEntries.stream().map(CompetitionEntry::joinedAt).toList());
        events.put(Measure.PODIUMS, podiumsOf(myEntries));
        return new AccountHistory(events);
    }

    /** Le premier achat exécuté de chaque classe d'actifs négociable. */
    private List<Instant> firstBuyOfEachClass(List<OrderSummary> executed) {
        Map<String, Instant> firstBuys = executed.stream()
                .filter(order -> BUY.equals(order.side()))
                .flatMap(order -> assetClassOf(order.symbol()).stream()
                        .map(assetClass -> Map.entry(assetClass, order.updatedAt())))
                .filter(buy -> TRADABLE_CLASSES.contains(buy.getKey()))
                .collect(Collectors.toMap(
                        Map.Entry::getKey, Map.Entry::getValue, BinaryOperator.minBy(Instant::compareTo)));
        return List.copyOf(firstBuys.values());
    }

    private Optional<String> assetClassOf(String symbol) {
        return catalogue.find(symbol).map(InstrumentTerms::assetClass);
    }

    /** Les concours finis dans les trois premiers, parmi au moins cinq inscrits : datés de leur fin. */
    private List<Instant> podiumsOf(List<CompetitionEntry> myEntries) {
        Map<UUID, Integer> participantCounts = entries.countByCompetition();
        return myEntries.stream()
                .filter(entry -> entry.finalResult()
                        .filter(result -> result.rank() <= Challenge.PODIUM_LAST_RANK)
                        .isPresent())
                .filter(entry ->
                        participantCounts.getOrDefault(entry.competitionId(), 0) >= Challenge.PODIUM_MIN_PARTICIPANTS)
                .flatMap(entry -> competitions.findById(entry.competitionId()).stream())
                .map(competition -> competition.draft().endsAt())
                .toList();
    }
}

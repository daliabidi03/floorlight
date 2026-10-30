package tn.esprit.floorlight.demo.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.SplittableRandom;
import java.util.random.RandomGenerator;

/**
 * Le plan d'un client de démonstration (ADR-017) : son profil, son nom, son e-mail du domaine
 * réservé {@code .test} (par cohorte), le jour rejoué où il arrive, ses portefeuilles et sa graine.
 *
 * @param joinDay rang du jour de bourse rejoué où le client s'inscrit (0 : le premier)
 */
public record DemoClientPlan(
        int number,
        DemoProfile profile,
        String displayName,
        long seed,
        int joinDay,
        List<PlannedPortfolio> portfolios) {

    /** Son e-mail dans une cohorte : chaque rejeu crée des comptes neufs (ADR-017). */
    public String email(int cohort) {
        return String.format("demo-c%d-%03d@clients.floorlight.test", cohort, number);
    }

    /** Un portefeuille prévu : son nom, sa devise et son capital de départ. */
    public record PlannedPortfolio(String name, String currency, BigDecimal initialCapital) {}

    /**
     * Répartition des profils sur 20 clients : 5 prudents, 4 actifs, 5 débutants, 2 spéculatifs,
     * 4 diversifiés. Les clients arrivent pendant les 20 premiers jours de bourse rejoués.
     */
    static final List<DemoProfile> PROFILE_CYCLE = List.of(
            DemoProfile.PRUDENT,
            DemoProfile.BEGINNER,
            DemoProfile.ACTIVE,
            DemoProfile.DIVERSIFIED,
            DemoProfile.PRUDENT,
            DemoProfile.BEGINNER,
            DemoProfile.SPECULATIVE,
            DemoProfile.ACTIVE,
            DemoProfile.PRUDENT,
            DemoProfile.DIVERSIFIED,
            DemoProfile.BEGINNER,
            DemoProfile.ACTIVE,
            DemoProfile.PRUDENT,
            DemoProfile.BEGINNER,
            DemoProfile.DIVERSIFIED,
            DemoProfile.SPECULATIVE,
            DemoProfile.PRUDENT,
            DemoProfile.ACTIVE,
            DemoProfile.BEGINNER,
            DemoProfile.DIVERSIFIED);

    static final int JOIN_WINDOW_DAYS = 20;
    /** Un portefeuille de plus pour un client sur trois (dans les devises de son profil). */
    static final double EXTRA_PORTFOLIO_PROBABILITY = 1.0 / 3;
    /** Capital arrondi au millier. */
    private static final BigDecimal THOUSAND = new BigDecimal("1000");

    public static List<DemoClientPlan> plan(int count, long seed) {
        List<DemoClientPlan> plans = new ArrayList<>(count);
        for (int number = 1; number <= count; number++) {
            DemoProfile profile = PROFILE_CYCLE.get((number - 1) % PROFILE_CYCLE.size());
            long clientSeed = new SplittableRandom(seed + number).nextLong();
            RandomGenerator random = new SplittableRandom(clientSeed);
            String code = String.format("%03d", number);
            plans.add(new DemoClientPlan(
                    number,
                    profile,
                    "Démo " + profile.label() + " " + code,
                    clientSeed,
                    random.nextInt(JOIN_WINDOW_DAYS),
                    portfoliosOf(profile, random)));
        }
        return List.copyOf(plans);
    }

    private static List<PlannedPortfolio> portfoliosOf(DemoProfile profile, RandomGenerator random) {
        List<String> currencies = profile.currencies();
        int count = 1;
        while (count < currencies.size() && random.nextDouble() < EXTRA_PORTFOLIO_PROBABILITY) {
            count++;
        }
        // Le diversifié ouvre toutes ses devises
        if (profile == DemoProfile.DIVERSIFIED) {
            count = currencies.size();
        }
        List<PlannedPortfolio> portfolios = new ArrayList<>(count);
        for (String currency : currencies.subList(0, count)) {
            double draw = profile.minimumCapital().doubleValue()
                    + random.nextDouble()
                            * profile.maximumCapital()
                                    .subtract(profile.minimumCapital())
                                    .doubleValue();
            BigDecimal capital = BigDecimal.valueOf(draw)
                    .divide(THOUSAND, 0, RoundingMode.HALF_EVEN)
                    .multiply(THOUSAND);
            portfolios.add(new PlannedPortfolio("Portefeuille " + currency, currency, capital.max(THOUSAND)));
        }
        return List.copyOf(portfolios);
    }
}

package tn.esprit.floorlight.demo.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;

/** Le plan des 200 clients de démonstration (ADR-017). */
class DemoClientPlanTest {

    private final List<DemoClientPlan> plans = DemoClientPlan.plan(200, 2026);

    @Test
    void twoHundredClientsOfFiveProfiles() {
        Map<DemoProfile, Long> byProfile =
                plans.stream().collect(Collectors.groupingBy(DemoClientPlan::profile, Collectors.counting()));

        assertThat(byProfile)
                .containsOnly(
                        Map.entry(DemoProfile.PRUDENT, 50L),
                        Map.entry(DemoProfile.ACTIVE, 40L),
                        Map.entry(DemoProfile.BEGINNER, 50L),
                        Map.entry(DemoProfile.SPECULATIVE, 20L),
                        Map.entry(DemoProfile.DIVERSIFIED, 40L));
    }

    @Test
    void eachClientHasAReservedTestAddressAndALabelledName() {
        assertThat(plans)
                .extracting(plan -> plan.email(2))
                .doesNotHaveDuplicates()
                .allSatisfy(email -> assertThat(email).endsWith("@clients.floorlight.test"));
        // Une cohorte nouvelle à chaque rejeu : jamais deux fois la même adresse
        assertThat(plans.getFirst().email(1)).isEqualTo("demo-c1-001@clients.floorlight.test");
        assertThat(plans.getFirst().email(2)).isEqualTo("demo-c2-001@clients.floorlight.test");
        assertThat(plans.getFirst().displayName()).isEqualTo("Démo Prudent 001");
        assertThat(plans).allSatisfy(plan -> {
            assertThat(plan.displayName()).startsWith("Démo ").hasSizeLessThanOrEqualTo(40);
            assertThat(plan.joinDay()).isBetween(0, DemoClientPlan.JOIN_WINDOW_DAYS - 1);
        });
    }

    @Test
    void noClientIsNamedActiveSinceThatWordIsALearnerStatus() {
        // EXT-242 : 200 comptes « Démo Actif 003 »… affichaient « Rien encore » sous le filtre
        // « Actifs » du suivi des apprenants ; le profil s'appelle « Dynamique »
        assertThat(plans).noneMatch(plan -> plan.displayName().contains("Actif"));
        assertThat(plans).anyMatch(plan -> plan.displayName().startsWith("Démo Dynamique "));
    }

    @Test
    void portfoliosUseTheProfileCurrenciesAndCapital() {
        assertThat(plans).allSatisfy(plan -> {
            assertThat(plan.portfolios()).isNotEmpty();
            assertThat(plan.portfolios()).allSatisfy(portfolio -> {
                assertThat(portfolio.currency()).isIn(plan.profile().currencies());
                assertThat(portfolio.initialCapital())
                        .isBetween(
                                plan.profile().minimumCapital().subtract(java.math.BigDecimal.valueOf(500)),
                                plan.profile().maximumCapital().add(java.math.BigDecimal.valueOf(500)));
            });
        });
        // Le diversifié tient un portefeuille dans chacune de ses devises, dont le dinar
        assertThat(plans)
                .filteredOn(plan -> plan.profile() == DemoProfile.DIVERSIFIED)
                .allSatisfy(plan -> assertThat(plan.portfolios())
                        .extracting(DemoClientPlan.PlannedPortfolio::currency)
                        .containsExactly("USD", "EUR", "TND"));
    }

    @Test
    void theSameSeedGivesTheSamePlan() {
        Map<String, DemoClientPlan> again = DemoClientPlan.plan(200, 2026).stream()
                .collect(Collectors.toMap(plan -> plan.email(1), Function.identity()));

        assertThat(plans)
                .allSatisfy(plan -> assertThat(again.get(plan.email(1))).isEqualTo(plan));
        assertThat(DemoClientPlan.plan(200, 7)).isNotEqualTo(plans);
    }
}

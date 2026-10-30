package tn.esprit.floorlight.admin.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** Filtre, tri, pagination et vue d'ensemble de la liste des clients (ADM-09). */
class ClientPerformancesTest {

    private static ClientPerformance client(String name, boolean isDemo, String returnRatio, String valueUsd) {
        return new ClientPerformance(
                UUID.randomUUID(),
                name,
                isDemo,
                "ACTIVE",
                List.of(),
                new BigDecimal(valueUsd),
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                returnRatio == null ? null : new BigDecimal(returnRatio),
                true,
                0,
                null,
                0);
    }

    private static final List<ClientPerformance> CLIENTS = List.of(
            client("Amira", false, "0.0500", "105000.00"),
            client("Démo Actif 002", true, "-0.1000", "90000.00"),
            client("Démo Prudent 001", true, "0.0200", "102000.00"),
            client("Bilel", false, null, "0.00"));

    private static List<String> names(ClientPerformancePage page) {
        return page.items().stream().map(ClientPerformance::displayName).toList();
    }

    @Test
    void theBestReturnsComeFirstAndClientsWithoutPortfolioLast() {
        ClientPerformancePage page =
                ClientPerformances.select(CLIENTS, ClientPopulation.ALL, "", ClientPerformanceSort.RETURN_DESC, 0, 20);

        assertThat(names(page)).containsExactly("Amira", "Démo Prudent 001", "Démo Actif 002", "Bilel");
        assertThat(page.totalCount()).isEqualTo(4);
    }

    @Test
    void demonstrationClientsAreCountedApartAndTheSearchIgnoresCase() {
        ClientPerformancePage demo =
                ClientPerformances.select(CLIENTS, ClientPopulation.DEMO, "", ClientPerformanceSort.NAME_ASC, 0, 20);
        ClientPerformancePage real =
                ClientPerformances.select(CLIENTS, ClientPopulation.REAL, "", ClientPerformanceSort.NAME_ASC, 0, 20);
        ClientPerformancePage searched = ClientPerformances.select(
                CLIENTS, ClientPopulation.ALL, "  prudent ", ClientPerformanceSort.NAME_ASC, 0, 20);

        assertThat(names(demo)).containsExactly("Démo Actif 002", "Démo Prudent 001");
        assertThat(names(real)).containsExactly("Amira", "Bilel");
        assertThat(names(searched)).containsExactly("Démo Prudent 001");
    }

    @Test
    void aPageHoldsItsSizeAndTheOverviewCountsEveryMatchingClient() {
        ClientPerformancePage second =
                ClientPerformances.select(CLIENTS, ClientPopulation.ALL, "", ClientPerformanceSort.VALUE_DESC, 1, 3);

        assertThat(names(second)).containsExactly("Bilel");
        // Rendements −0,10 ; 0,02 ; 0,05 : médiane 0,02, deux en gain, un en perte
        assertThat(second.overview()).isEqualTo(new ClientPerformanceOverview(4, 3, 2, 1, new BigDecimal("0.0200")));
        assertThat(ClientPerformances.select(CLIENTS, ClientPopulation.ALL, "", ClientPerformanceSort.NAME_ASC, 9, 3)
                        .items())
                .isEmpty();
    }

    @Test
    void theMedianOfAnEvenCountIsTheMeanOfTheTwoMiddleValues() {
        assertThat(ClientPerformances.median(List.of(new BigDecimal("0.0100"), new BigDecimal("0.0300"))))
                .isEqualByComparingTo("0.0200");
        assertThat(ClientPerformances.median(List.of())).isNull();
    }
}

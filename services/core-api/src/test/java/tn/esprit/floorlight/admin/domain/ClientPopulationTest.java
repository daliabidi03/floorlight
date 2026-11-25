package tn.esprit.floorlight.admin.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** AUD-28 : un compte de parcours n'est jamais un client réel. */
class ClientPopulationTest {

    @Test
    void aJourneyAccountIsATestNeverAReal() {
        assertThat(ClientPopulation.REAL.includes(false, true)).isFalse();
        assertThat(ClientPopulation.TEST.includes(false, true)).isTrue();
        assertThat(ClientPopulation.ALL.includes(false, true)).isTrue();
        assertThat(ClientPopulation.DEMO.includes(false, true)).isFalse();
    }

    @Test
    void aRealClientAndADemoClientKeepTheirPopulation() {
        assertThat(ClientPopulation.REAL.includes(false, false)).isTrue();
        assertThat(ClientPopulation.TEST.includes(false, false)).isFalse();
        assertThat(ClientPopulation.DEMO.includes(true, false)).isTrue();
        assertThat(ClientPopulation.REAL.includes(true, false)).isFalse();
    }

    @Test
    void theSqlFiltersMatchThePopulations() {
        assertThat(ClientPopulation.REAL.demoFilter()).isFalse();
        assertThat(ClientPopulation.REAL.testFilter()).isFalse();
        assertThat(ClientPopulation.TEST.testFilter()).isTrue();
        assertThat(ClientPopulation.ALL.demoFilter()).isNull();
        assertThat(ClientPopulation.ALL.testFilter()).isNull();
        assertThat(ClientPopulation.DEMO.testFilter()).isNull();
    }
}

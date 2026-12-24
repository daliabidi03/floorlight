package tn.esprit.floorlight.learning.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.portfolio.OwnerPortfolioValues.PortfolioMove;
import tn.esprit.floorlight.portfolio.OwnerPortfolioValues.PositionMove;

/** Ce que Dali dit d'un portefeuille qui a baissé (EXT-244) : des chiffres lus, jamais devinés. */
class DaliPersonalFactsTest {

    @Test
    void theFallingPositionsAreNamedFromTheLargestLoss() {
        String line = lineOf(List.of(move("AAPL", "30"), move("KO", "-90"), move("XOM", "-10.50")), List.of());

        assertThat(line)
                .contains("-70,50 USD sur vos positions actuelles depuis la clôture précédente")
                .contains("En baisse : KO (-90,00 USD), XOM (-10,50 USD).")
                .doesNotContain("AAPL");
    }

    @Test
    void nothingFallingIsSaid() {
        assertThat(lineOf(List.of(move("AAPL", "30")), List.of()))
                .contains("+30,00 USD")
                .contains("Aucune position n'est en baisse.");
    }

    @Test
    void aMissingPriceIsSaidNeverGuessed() {
        assertThat(lineOf(List.of(), List.of("KO"))).contains("je ne sais pas").contains("KO");
        assertThat(lineOf(List.of(move("AAPL", "-3")), List.of("KO"))).contains("non comptés : KO.");
        assertThat(lineOf(List.of(), List.of())).contains("aucune position ouverte");
    }

    private static PositionMove move(String symbol, String change) {
        return new PositionMove(symbol, new BigDecimal(change));
    }

    private static String lineOf(List<PositionMove> known, List<String> unknown) {
        return DaliPersonalFacts.moveLineOf(new PortfolioMove("Croissance", "USD", true, known, unknown));
    }
}

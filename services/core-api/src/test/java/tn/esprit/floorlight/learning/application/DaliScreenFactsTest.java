package tn.esprit.floorlight.learning.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.learning.domain.DaliEngine.Passage;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.market.LatestPrice;
import tn.esprit.floorlight.market.LatestPrices;

/** Les données de l'écran ouvert : la fiche d'un instrument, son prix et la catégorie du prix (ADR-078 D2). */
class DaliScreenFactsTest {

    private static final Set<String> CLIENT = Set.of("market:read");
    private final InstrumentCatalogue catalogue = mock(InstrumentCatalogue.class);
    private final LatestPrices prices = mock(LatestPrices.class);
    private final DaliScreenFacts facts = new DaliScreenFacts(catalogue, prices);

    @Test
    void theSheetOfAnInstrumentSaysWhatItIsAndTheCategoryOfItsPrice() {
        when(catalogue.find("GC"))
                .thenReturn(Optional.of(new InstrumentTerms(
                        "GC", "Or", "COMMODITY", "XCEC", "USD", new BigDecimal("0.10"), BigDecimal.ONE, true)));
        when(prices.latest("GC"))
                .thenReturn(Optional.of(new LatestPrice(
                        "GC", new BigDecimal("2650.40"), null, "REAL_DELAYED", Instant.parse("2026-11-14T12:00:00Z"))));

        Passage sheet = facts.of("/markets/gc", CLIENT).orElseThrow();

        assertThat(sheet.id()).isEqualTo("screen:/markets/GC");
        assertThat(sheet.text())
                .contains("GC, « Or », matière première, place XCEC, coté en USD")
                .contains("pas de cotation 0,10, quotité 1")
                // Séparateur des milliers de fr-FR : l'espace fine insécable
                .contains(
                        "Dernier prix : 2\u202f650,40 USD, cotation différée d'une source publique, à 14/11/2026 13:00");
        assertThat(sheet.audience()).isEqualTo("market:read");
    }

    @Test
    void nothingOutsideAnInstrumentSheetOrWithoutTheRightToReadMarkets() {
        when(catalogue.find("GC"))
                .thenReturn(Optional.of(new InstrumentTerms(
                        "GC", "Or", "COMMODITY", "XCEC", "USD", new BigDecimal("0.10"), BigDecimal.ONE, true)));

        assertThat(facts.of("/markets/GC", Set.of())).isEmpty();
        assertThat(facts.of("/markets/places", CLIENT)).isEmpty();
        assertThat(facts.of("/dashboard", CLIENT)).isEmpty();
        assertThat(facts.of("/markets/INCONNU", CLIENT)).isEmpty();
        assertThat(facts.of(null, CLIENT)).isEmpty();
    }

    @Test
    void anInstrumentWithoutPriceYetSaysSo() {
        when(catalogue.find("KO"))
                .thenReturn(Optional.of(new InstrumentTerms(
                        "KO", "Coca-Cola", "EQUITY", "XNYS", "USD", new BigDecimal("0.01"), BigDecimal.ONE, true)));
        when(prices.latest("KO")).thenReturn(Optional.empty());

        assertThat(facts.of("/markets/KO", CLIENT).orElseThrow().text()).endsWith("Aucun prix reçu pour le moment.");
    }
}

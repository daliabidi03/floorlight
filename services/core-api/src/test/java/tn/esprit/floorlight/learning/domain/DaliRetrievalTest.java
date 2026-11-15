package tn.esprit.floorlight.learning.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.learning.domain.DaliEngine.Passage;

/** Chercher large : fusion des classements par leurs rangs, sens, écran ouvert (ADR-078 D2). */
class DaliRetrievalTest {

    private static Passage passage(String id) {
        return new Passage(id, "GLOSSARY", id, "", "", "Le glossaire", DaliEngine.EVERYONE);
    }

    private static final Passage A = passage("a");
    private static final Passage B = passage("b");
    private static final Passage C = passage("c");

    @Test
    void beingWellPlacedInTwoRankingsBeatsBeingFirstInOne() {
        // Calculé à la main, k = 60 : A = 1/61 = 0,016393 ; B = 1/62 + 1/62 = 0,032258 ;
        // C = 1/63 + 1/61 = 0,032266 ; donc C, puis B, puis A
        List<Passage> fused = DaliRetrieval.fused(List.of(List.of(A, B, C), List.of(C, B)), 3);

        assertThat(fused).containsExactly(C, B, A);
    }

    @Test
    void theFusionKeepsOnlyTheBestPassages() {
        assertThat(DaliRetrieval.fused(List.of(List.of(A, B, C)), 2)).containsExactly(A, B);
        assertThat(DaliRetrieval.fused(List.of(), 2)).isEmpty();
    }

    @Test
    void theClosestPassageByMeaningHasTheHighestCosine() {
        Map<Passage, float[]> vectors = new LinkedHashMap<>();
        vectors.put(A, new float[] {1, 0});
        vectors.put(B, new float[] {0.6f, 0.8f});
        vectors.put(C, new float[] {0, 1});

        // (0 ; 1) : cosinus 0 avec A, 0,8 avec B, 1 avec C
        assertThat(DaliRetrieval.closest(new float[] {0, 1}, vectors, 2)).containsExactly(C, B);
        assertThat(DaliRetrieval.cosine(new float[] {0.6f, 0.8f}, new float[] {0, 1}))
                .isCloseTo(0.8, within(1e-6));
        assertThat(DaliRetrieval.cosine(new float[] {1}, new float[] {1, 0})).isZero();
    }

    @Test
    void thePassageOfTheOpenScreenIsAddedWhenTheSearchMissedIt() {
        Passage trade =
                new Passage("page:/trade", "PAGE", "Passer un ordre", "", "/trade", "La page", DaliEngine.EVERYONE);
        Passage sheet =
                new Passage("page:/markets/:symbol", "PAGE", "Fiche actif", "", "", "La page", DaliEngine.EVERYONE);
        List<Passage> readable = List.of(A, trade, sheet);

        assertThat(DaliRetrieval.withOpenPage(List.of(A), readable, "/markets/KO"))
                .containsExactly(A, sheet);
        assertThat(DaliRetrieval.withOpenPage(List.of(trade), readable, "/trade"))
                .containsExactly(trade);
        assertThat(DaliRetrieval.withOpenPage(List.of(A), readable, "")).containsExactly(A);
    }

    @Test
    void theSearchByWordsFindsAPassageFromACleanQuery() {
        Passage spread = new Passage(
                "glossary:bid-ask-spread",
                "GLOSSARY",
                "Fourchette (spread)",
                "L'écart entre le prix acheteur et le prix vendeur.",
                "",
                "Le glossaire",
                DaliEngine.EVERYONE);
        Passage curve = new Passage(
                "glossary:yield-curve",
                "GLOSSARY",
                "Courbe des taux",
                "Les taux d'un même émetteur selon la durée.",
                "",
                "Le glossaire",
                DaliEngine.EVERYONE);

        assertThat(DaliEngine.search("Qu'est-ce que la fourchette (spread) ?", List.of(curve, spread), 5))
                .first()
                .isEqualTo(spread);
        assertThat(DaliEngine.search("", List.of(curve, spread), 5)).isEmpty();
    }
}

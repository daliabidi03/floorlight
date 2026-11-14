package tn.esprit.floorlight.learning.domain;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import tn.esprit.floorlight.learning.domain.DaliEngine.Passage;

/**
 * Chercher large (ADR-078 D2) : plusieurs classements de passages (par les mots, par le sens, pour
 * chaque requête) fusionnés par leurs rangs, puis l'écran ouvert ajouté s'il n'y est pas.
 */
public final class DaliRetrieval {

    /**
     * La constante de la fusion par les rangs (Cormack, Clarke et Büttcher, 2009) : un passage au
     * rang r d'un classement reçoit 1 / (k + r). Avec k = 60, être bien placé dans plusieurs
     * classements compte plus qu'être premier dans un seul.
     */
    static final int RANK_FUSION_K = 60;

    private DaliRetrieval() {}

    /**
     * Les passages des classements fusionnés : la somme de 1 / (k + rang) sur les classements où
     * chacun apparaît (rang 1 pour le premier), du plus haut au plus bas ; à égalité, l'ordre du
     * premier classement où il apparaît.
     */
    public static List<Passage> fused(List<List<Passage>> rankings, int limit) {
        Map<String, Passage> passages = new LinkedHashMap<>();
        Map<String, Double> scores = new LinkedHashMap<>();
        for (List<Passage> ranking : rankings) {
            for (int rank = 1; rank <= ranking.size(); rank++) {
                Passage passage = ranking.get(rank - 1);
                passages.putIfAbsent(passage.id(), passage);
                scores.merge(passage.id(), 1.0 / (RANK_FUSION_K + rank), Double::sum);
            }
        }
        return scores.entrySet().stream()
                .sorted(Map.Entry.<String, Double>comparingByValue(Comparator.reverseOrder()))
                .limit(limit)
                .map(entry -> passages.get(entry.getKey()))
                .toList();
    }

    /** Les passages les plus proches par le sens : produit scalaire de vecteurs de longueur 1. */
    public static List<Passage> closest(float[] query, Map<Passage, float[]> vectors, int limit) {
        return vectors.entrySet().stream()
                .sorted(Comparator.comparingDouble(
                                (Map.Entry<Passage, float[]> entry) -> cosine(query, entry.getValue()))
                        .reversed())
                .limit(limit)
                .map(Map.Entry::getKey)
                .toList();
    }

    /** Le cosinus de deux vecteurs déjà normalisés (ai-service les rend de longueur 1). */
    static double cosine(float[] first, float[] second) {
        if (first.length != second.length) {
            return 0;
        }
        double sum = 0;
        for (int index = 0; index < first.length; index++) {
            sum += first[index] * second[index];
        }
        return sum;
    }

    /** Le passage de l'écran ouvert, s'il est lisible : la réponse à « cette page » ou « ce bouton ». */
    public static List<Passage> withOpenPage(List<Passage> candidates, List<Passage> readable, String page) {
        if (page == null || page.isEmpty()) {
            return candidates;
        }
        return readable.stream()
                .filter(passage -> "PAGE".equals(passage.kind()) && DaliEngine.matchesPage(passage.id(), page))
                .findFirst()
                .filter(open ->
                        candidates.stream().noneMatch(passage -> passage.id().equals(open.id())))
                .map(open -> Stream.concat(candidates.stream(), Stream.of(open)).toList())
                .orElse(candidates);
    }
}

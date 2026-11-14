package tn.esprit.floorlight.learning.domain;

import java.util.List;
import java.util.Map;

/**
 * Les questions que Dali propose sur chaque page (EXT-119) : trois par page, sinon trois questions
 * générales. Une adresse à paramètre (« /markets/KO ») prend celles de son motif
 * (« /markets/:symbol »). Chacune a une réponse dans le corpus : un test le vérifie.
 */
public record DaliSuggestions(List<String> defaults, Map<String, List<String>> pages) {

    /** Trois questions par page : ce que montre le panneau vide. */
    public static final int COUNT = 3;

    public DaliSuggestions {
        defaults = List.copyOf(defaults);
        pages = Map.copyOf(pages);
    }

    public List<String> forPage(String path) {
        if (pages.containsKey(path)) {
            return pages.get(path);
        }
        return pages.entrySet().stream()
                .filter(entry -> entry.getKey().contains(":") && matches(entry.getKey(), path))
                .map(Map.Entry::getValue)
                .findFirst()
                .orElse(defaults);
    }

    /** « /markets/:symbol » et « /markets/KO » : même nombre de segments, les fixes égaux. */
    static boolean matches(String pattern, String path) {
        String[] expected = pattern.split("/", -1);
        String[] actual = path.split("/", -1);
        if (expected.length != actual.length) {
            return false;
        }
        for (int index = 0; index < expected.length; index++) {
            if (!expected[index].startsWith(":") && !expected[index].equals(actual[index])) {
                return false;
            }
        }
        return true;
    }
}

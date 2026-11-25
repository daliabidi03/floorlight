package tn.esprit.floorlight.admin.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Locale;
import java.util.Objects;

/** Filtre, tri, pagination et vue d'ensemble de la liste des clients (ADM-09). */
public final class ClientPerformances {

    private static final BigDecimal TWO = BigDecimal.valueOf(2);

    private ClientPerformances() {}

    /**
     * @param search texte cherché dans le pseudonyme, sans tenir compte de la casse ; vide : tous
     */
    public static ClientPerformancePage select(
            List<ClientPerformance> all,
            ClientPopulation population,
            String search,
            ClientPerformanceSort sort,
            int page,
            int size) {
        String wanted = search == null ? "" : search.strip().toLowerCase(Locale.ROOT);
        List<ClientPerformance> matching = all.stream()
                .filter(client -> population.includes(client.isDemo(), client.isTestAccount()))
                .filter(client -> client.displayName().toLowerCase(Locale.ROOT).contains(wanted))
                .sorted(sort.comparator())
                .toList();
        int from = (int) Math.min((long) page * size, matching.size());
        int to = Math.min(from + size, matching.size());
        return new ClientPerformancePage(matching.subList(from, to), page, size, matching.size(), overviewOf(matching));
    }

    static ClientPerformanceOverview overviewOf(List<ClientPerformance> clients) {
        List<BigDecimal> returns = clients.stream()
                .map(ClientPerformance::returnRatio)
                .filter(Objects::nonNull)
                .sorted()
                .toList();
        long inProfit = returns.stream().filter(ratio -> ratio.signum() > 0).count();
        long inLoss = returns.stream().filter(ratio -> ratio.signum() < 0).count();
        return new ClientPerformanceOverview(clients.size(), returns.size(), inProfit, inLoss, median(returns));
    }

    /** Médiane d'une liste triée : la valeur du milieu, ou la moyenne des deux du milieu. */
    static BigDecimal median(List<BigDecimal> sorted) {
        if (sorted.isEmpty()) {
            return null;
        }
        int middle = sorted.size() / 2;
        if (sorted.size() % 2 == 1) {
            return sorted.get(middle);
        }
        return sorted.get(middle - 1)
                .add(sorted.get(middle))
                .divide(TWO, ClientPortfolio.RATIO_SCALE, RoundingMode.HALF_EVEN);
    }
}

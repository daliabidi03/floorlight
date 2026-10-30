package tn.esprit.floorlight.admin.domain;

import java.util.List;

/** Une page de la liste des clients, et la vue d'ensemble de tous ceux qui correspondent. */
public record ClientPerformancePage(
        List<ClientPerformance> items, int page, int size, long totalCount, ClientPerformanceOverview overview) {

    public ClientPerformancePage {
        items = List.copyOf(items);
    }
}

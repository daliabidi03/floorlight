package tn.esprit.floorlight.identity.application;

import java.util.List;

/** Une page de la liste des utilisateurs (ADM-01). */
public record UserPage(List<AccountView> users, int page, int size, long totalCount) {

    public UserPage {
        users = List.copyOf(users);
    }
}

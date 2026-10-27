package tn.esprit.floorlight.identity.domain;

import java.util.List;

/** Une page de résultats et le nombre total de comptes correspondant aux filtres. */
public record UserSearchResult(List<UserAccount> users, long totalCount) {

    public UserSearchResult {
        users = List.copyOf(users);
    }
}

package tn.esprit.floorlight.identity.application;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.UserDirectory;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.identity.domain.UserAccounts;
import tn.esprit.floorlight.identity.domain.UserSearchCriteria;
import tn.esprit.floorlight.identity.domain.UserSort;

/** Implémentation de l'API publique {@link UserDirectory} du module. */
@Service
class UserDirectoryService implements UserDirectory {

    private final UserAccounts accounts;

    UserDirectoryService(UserAccounts accounts) {
        this.accounts = accounts;
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, String> displayNames(Collection<UUID> userIds) {
        return accounts.findAllById(userIds).stream()
                .collect(Collectors.toUnmodifiableMap(UserAccount::id, UserAccount::displayName));
    }

    @Override
    @Transactional(readOnly = true)
    public boolean isDemoAccount(UUID userId) {
        return accounts.findAllById(List.of(userId)).stream().anyMatch(UserAccount::isDemo);
    }

    @Override
    @Transactional(readOnly = true)
    public Set<UUID> idsByDisplayNameFragment(String fragment, int limit) {
        UserSearchCriteria criteria = new UserSearchCriteria(fragment, null, null, null, null);
        return accounts.search(criteria, UserSort.NEWEST_FIRST, 0, limit).users().stream()
                .map(UserAccount::id)
                .collect(Collectors.toUnmodifiableSet());
    }
}

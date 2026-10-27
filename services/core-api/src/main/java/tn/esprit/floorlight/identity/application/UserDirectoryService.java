package tn.esprit.floorlight.identity.application;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.UserDirectory;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.identity.domain.UserAccounts;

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
}

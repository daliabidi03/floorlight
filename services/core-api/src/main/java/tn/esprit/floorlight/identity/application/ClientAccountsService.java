package tn.esprit.floorlight.identity.application;

import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.ClientAccounts;
import tn.esprit.floorlight.identity.domain.UserAccounts;

@Service
class ClientAccountsService implements ClientAccounts {

    private final UserAccounts accounts;

    ClientAccountsService(UserAccounts accounts) {
        this.accounts = accounts;
    }

    @Override
    @Transactional(readOnly = true)
    public List<ClientAccount> all() {
        return accounts.findClientAccounts().stream()
                .map(client -> new ClientAccount(
                        client.id(),
                        client.displayName(),
                        client.isDemo(),
                        client.isTestAccount(),
                        client.status().name(),
                        client.createdAt(),
                        client.lastLoginAt()))
                .toList();
    }
}

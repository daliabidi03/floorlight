package tn.esprit.floorlight.identity.application;

import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.AccountRoster;
import tn.esprit.floorlight.identity.domain.RosterEntries;

@Service
class AccountRosterService implements AccountRoster {

    private final RosterEntries entries;

    AccountRosterService(RosterEntries entries) {
        this.entries = entries;
    }

    @Override
    @Transactional(readOnly = true)
    public List<RosterAccount> all() {
        return entries.findAll().stream()
                .map(entry -> new RosterAccount(
                        entry.id(),
                        entry.displayName(),
                        entry.accountType().name(),
                        entry.roles(),
                        entry.status().name(),
                        entry.isDemo(),
                        entry.lastLoginAt()))
                .toList();
    }
}

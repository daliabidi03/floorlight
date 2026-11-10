package tn.esprit.floorlight.identity.application;

import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.MailContacts;
import tn.esprit.floorlight.identity.domain.AccountStatus;
import tn.esprit.floorlight.identity.domain.UserAccounts;

/** L'adresse déchiffrée d'un compte actif, pour les e-mails de notification (EXT-54). */
@Service
class MailContactsService implements MailContacts {

    private final UserAccounts accounts;

    MailContactsService(UserAccounts accounts) {
        this.accounts = accounts;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<MailContact> contactOf(UUID userId) {
        return accounts.findById(userId)
                .filter(user -> user.status() == AccountStatus.ACTIVE)
                .flatMap(user -> user.email().map(email -> new MailContact(email, user.displayName())));
    }
}

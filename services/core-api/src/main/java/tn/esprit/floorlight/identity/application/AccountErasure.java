package tn.esprit.floorlight.identity.application;

import java.time.Instant;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.identity.domain.SavedViews;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.identity.domain.UserPreferencesStore;
import tn.esprit.floorlight.identity.domain.Watchlists;

/**
 * Efface un compte (SEC-05, ADR-044 D1), que la demande vienne de son titulaire ou d'un
 * administrateur : sessions et liens fermés, préférences, vues et liste de suivi retirées, données personnelles
 * effacées. La ligne du compte reste, sans rien qui permette de retrouver la personne : ses ordres,
 * ses mouvements et le journal d'audit sont en ajout seul et gardent leur sens. Appelé dans la
 * transaction de l'appelant.
 */
@Component
class AccountErasure {

    private final SessionService sessions;
    private final OneTimeTokens oneTimeTokens;
    private final UserPreferencesStore preferencesStore;
    private final SavedViews savedViews;
    private final Watchlists watchlists;

    AccountErasure(
            SessionService sessions,
            OneTimeTokens oneTimeTokens,
            UserPreferencesStore preferencesStore,
            SavedViews savedViews,
            Watchlists watchlists) {
        this.sessions = sessions;
        this.oneTimeTokens = oneTimeTokens;
        this.preferencesStore = preferencesStore;
        this.savedViews = savedViews;
        this.watchlists = watchlists;
    }

    void erase(UserAccount user, Instant now) {
        sessions.revokeAll(user.id(), now);
        oneTimeTokens.cancelAll(user.id(), now);
        preferencesStore.deleteById(user.id());
        savedViews.deleteAllOf(user.id());
        watchlists.deleteAllOf(user.id());
        user.anonymize(now);
    }
}

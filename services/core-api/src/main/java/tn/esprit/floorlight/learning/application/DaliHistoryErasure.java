package tn.esprit.floorlight.learning.application;

import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.identity.AccountErased;

/** Un compte effacé (SEC-05, EXT-116) perd ses conversations avec Dali, dans la même transaction. */
@Component
class DaliHistoryErasure {

    private final DaliHistory history;

    DaliHistoryErasure(DaliHistory history) {
        this.history = history;
    }

    @EventListener
    void onErased(AccountErased erased) {
        history.eraseAllOf(erased.userId());
    }
}

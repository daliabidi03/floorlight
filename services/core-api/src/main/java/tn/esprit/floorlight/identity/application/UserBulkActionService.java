package tn.esprit.floorlight.identity.application;

import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.identity.domain.AccountStatus;
import tn.esprit.floorlight.shared.BusinessException;

/**
 * Actions groupées de l'écran « Utilisateurs et rôles » (EXT-27, ADR-044 D4). Volontairement sans
 * transaction englobante : chaque compte est traité et audité dans sa propre transaction, un refus
 * n'annule pas les autres, et la réponse dit compte par compte ce qui est fait.
 */
@Service
public class UserBulkActionService {

    /** Au-delà, l'administrateur filtre d'abord : une erreur de sélection reste rattrapable. */
    public static final int MAX_BULK_USERS = 100;

    /** Les actions réversibles ; la suppression se confirme compte par compte. */
    public enum BulkUserAction {
        DISABLE,
        ENABLE,
        UNLOCK,
        REVOKE_SESSIONS
    }

    /** Résultat pour un compte : fait, ou refusé avec le code et la raison donnés par la règle. */
    public record BulkOutcome(UUID userId, boolean isDone, String code, String message) {

        static BulkOutcome done(UUID userId) {
            return new BulkOutcome(userId, true, null, null);
        }

        static BulkOutcome refused(UUID userId, BusinessException refusal) {
            return new BulkOutcome(userId, false, refusal.code(), refusal.getMessage());
        }
    }

    private final UserAdministrationService administration;

    UserBulkActionService(UserAdministrationService administration) {
        this.administration = administration;
    }

    public List<BulkOutcome> apply(Actor admin, BulkUserAction action, List<UUID> userIds) {
        return userIds.stream()
                .distinct()
                .map(userId -> applyTo(admin, action, userId))
                .toList();
    }

    private BulkOutcome applyTo(Actor admin, BulkUserAction action, UUID userId) {
        try {
            switch (action) {
                case DISABLE -> administration.changeStatus(admin, userId, AccountStatus.DISABLED);
                case ENABLE -> administration.changeStatus(admin, userId, AccountStatus.ACTIVE);
                case UNLOCK -> administration.unlock(admin, userId);
                case REVOKE_SESSIONS -> administration.revokeSessions(admin, userId);
            }
            return BulkOutcome.done(userId);
        } catch (BusinessException refusal) {
            return BulkOutcome.refused(userId, refusal);
        }
    }
}

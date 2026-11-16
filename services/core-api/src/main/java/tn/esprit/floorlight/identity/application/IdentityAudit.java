package tn.esprit.floorlight.identity.application;

import java.util.Map;
import java.util.Set;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.identity.domain.Role;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;

/**
 * Publie les actions importantes de l'identité vers le journal d'audit (SEC-07). L'écriture a lieu
 * dans la transaction en cours : l'action et sa trace sont validées ensemble (ADR-005 §5).
 */
@Component
class IdentityAudit {

    /** La cible d'une ligne d'audit qui porte sur un rôle, pas sur un compte. */
    static final String ROLE_TARGET = "ROLE";

    private final ApplicationEventPublisher events;

    IdentityAudit(ApplicationEventPublisher events) {
        this.events = events;
    }

    /** Un utilisateur agit sur son propre compte. */
    void ownAction(UserAccount user, AuditAction action) {
        ownAction(user, action, Map.of());
    }

    void ownAction(UserAccount user, AuditAction action, Map<String, String> details) {
        events.publishEvent(AuditableAction.onOwnAccount(user.id(), user.roleCodes(), action, details));
    }

    /** Un administrateur agit sur le compte d'un autre utilisateur. */
    void adminAction(Actor admin, UserAccount target, AuditAction action, Map<String, String> details) {
        events.publishEvent(new AuditableAction(
                admin.id(),
                admin.roles(),
                action,
                AuditableAction.USER_TARGET,
                target.id().toString(),
                details));
    }

    /** Un administrateur ouvre l'aperçu d'un rôle (EXT-127) : la cible est le rôle, jamais un compte. */
    void rolePreview(Actor admin, Role role) {
        events.publishEvent(new AuditableAction(
                admin.id(), admin.roles(), AuditAction.ROLE_PREVIEW_OPENED, ROLE_TARGET, role.name(), Map.of()));
    }

    /** Un administrateur exporte une liste : aucune cible, les filtres et le nombre de lignes. */
    void adminExport(Actor admin, AuditAction action, Map<String, String> details) {
        events.publishEvent(new AuditableAction(admin.id(), admin.roles(), action, null, null, details));
    }

    /** Échec de connexion sur une adresse inconnue : aucun acteur, et surtout pas l'e-mail saisi. */
    void anonymousLoginFailure(String reason) {
        events.publishEvent(
                new AuditableAction(null, Set.of(), AuditAction.LOGIN_FAILED, null, null, Map.of("reason", reason)));
    }
}

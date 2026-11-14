package tn.esprit.floorlight.identity.application;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.identity.domain.UserAccounts;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Mes sessions ouvertes, depuis le profil (EXT-102) : les voir, fermer celle d'un autre appareil, ou
 * toutes les autres d'un coup.
 * Le serveur vérifie que la session est bien la vôtre ; la session de ce navigateur se ferme par
 * « Se déconnecter ». Chaque fermeture entre au journal d'audit.
 */
@Service
public class MySessionsService {

    private final SessionService sessions;
    private final UserAccounts accounts;
    private final IdentityAudit audit;
    private final Clock clock;

    MySessionsService(SessionService sessions, UserAccounts accounts, IdentityAudit audit, Clock clock) {
        this.sessions = sessions;
        this.accounts = accounts;
        this.audit = audit;
        this.clock = clock;
    }

    /** @param currentSessionId la session de ce navigateur (revendication {@code sid}) ; nulle si inconnue */
    @Transactional(readOnly = true)
    public List<ActiveSession> list(UUID userId, UUID currentSessionId) {
        return sessions.activeSessions(userId, currentSessionId, clock.instant());
    }

    @Transactional
    public void close(UUID userId, UUID sessionId, UUID currentSessionId) {
        Instant now = clock.instant();
        if (!sessions.belongsTo(sessionId, userId)) {
            throw new BusinessException(Kind.NOT_FOUND, "SESSION_NOT_FOUND", "Cette session n'existe pas ou plus.");
        }
        if (sessionId.equals(currentSessionId)) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST,
                    "CURRENT_SESSION",
                    "C'est la session de ce navigateur : utilisez « Se déconnecter ».");
        }
        sessions.revokeFamily(sessionId, now);
        UserAccount user = accounts.findById(userId).orElseThrow(IdentityErrors::userNotFound);
        audit.ownAction(user, AuditAction.SESSION_CLOSED);
    }

    /**
     * Ferme toutes les sessions sauf celle de ce navigateur (téléphone perdu, ordinateur partagé),
     * en une seule action au journal d'audit. Sans session courante connue (jeton d'avant ce champ),
     * refus : elle serait fermée avec les autres.
     *
     * @return le nombre de sessions fermées
     */
    @Transactional
    public int closeOthers(UUID userId, UUID currentSessionId) {
        if (currentSessionId == null) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST,
                    "CURRENT_SESSION_UNKNOWN",
                    "Reconnectez-vous d'abord : la session de ce navigateur n'est pas reconnue.");
        }
        Instant now = clock.instant();
        List<ActiveSession> others = sessions.activeSessions(userId, currentSessionId, now).stream()
                .filter(session -> !session.isCurrent())
                .toList();
        others.forEach(session -> sessions.revokeFamily(session.id(), now));
        if (!others.isEmpty()) {
            UserAccount user = accounts.findById(userId).orElseThrow(IdentityErrors::userNotFound);
            audit.ownAction(user, AuditAction.OTHER_SESSIONS_CLOSED);
        }
        return others.size();
    }
}

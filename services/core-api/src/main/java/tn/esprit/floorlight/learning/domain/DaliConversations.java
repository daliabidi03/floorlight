package tn.esprit.floorlight.learning.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Les conversations avec Dali (port du domaine, réalisé par Spring Data JPA). */
public interface DaliConversations {

    DaliConversation save(DaliConversation conversation);

    /** Une conversation, seulement si elle appartient à ce compte. */
    Optional<DaliConversation> findByIdAndUserId(UUID id, UUID userId);

    /** Les conversations d'un compte, la plus récente d'abord. */
    List<DaliConversation> findByUserIdOrderByUpdatedAtDesc(UUID userId);

    void delete(DaliConversation conversation);

    /** Un compte effacé (SEC-05) : ses échanges partent avec, par la base (ON DELETE CASCADE). */
    void deleteByUserId(UUID userId);

    long count();

    /** Combien de comptes ont au moins une conversation : un compteur, jamais un contenu. */
    long countDistinctUsers();
}

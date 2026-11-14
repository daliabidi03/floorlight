package tn.esprit.floorlight.learning.infrastructure;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import tn.esprit.floorlight.learning.domain.DaliConversation;
import tn.esprit.floorlight.learning.domain.DaliConversations;

/** Implémentation du port {@link DaliConversations} par Spring Data JPA. */
public interface SpringDataDaliConversations extends JpaRepository<DaliConversation, UUID>, DaliConversations {

    @Override
    @Modifying
    @Query("DELETE FROM DaliConversation c WHERE c.userId = :userId")
    void deleteByUserId(UUID userId);

    @Override
    @Query("SELECT COUNT(DISTINCT c.userId) FROM DaliConversation c")
    long countDistinctUsers();
}

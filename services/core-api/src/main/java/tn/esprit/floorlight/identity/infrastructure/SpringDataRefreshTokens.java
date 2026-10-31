package tn.esprit.floorlight.identity.infrastructure;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import tn.esprit.floorlight.identity.domain.RefreshToken;
import tn.esprit.floorlight.identity.domain.RefreshTokens;

/** Implémentation du port {@link RefreshTokens} par Spring Data JPA. */
public interface SpringDataRefreshTokens extends JpaRepository<RefreshToken, UUID>, RefreshTokens {

    /** {@code SELECT … FOR UPDATE} : deux rafraîchissements du même jeton ne peuvent pas réussir tous les deux. */
    @Override
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<RefreshToken> findByTokenHash(String tokenHash);

    @Override
    @Query(
            "SELECT token FROM RefreshToken token WHERE token.issuedRefreshToken IS NOT NULL AND token.revokedAt < :limit")
    List<RefreshToken> findHoldingAnIssuedPairRotatedBefore(@Param("limit") Instant limit);

    @Override
    @Modifying
    @Query("""
            DELETE FROM RefreshToken token
            WHERE token.expiresAt < :limit
              AND NOT EXISTS (
                  SELECT kept.id FROM RefreshToken kept
                  WHERE kept.successorId = token.id AND kept.expiresAt >= :limit)
            """)
    int deleteExpiredBefore(@Param("limit") Instant limit);
}

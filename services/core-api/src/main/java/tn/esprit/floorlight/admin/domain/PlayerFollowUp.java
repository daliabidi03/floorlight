package tn.esprit.floorlight.admin.domain;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import tn.esprit.floorlight.admin.domain.GameRoomPlayers.GamePlayer;

/**
 * Une ligne du suivi des joueurs (EXT-48) : le compte, ses leçons lues dans l'Académie et sa
 * Salle des jeux. La dernière activité est la plus récente des deux.
 */
public record PlayerFollowUp(
        UUID playerId,
        String displayName,
        String accountType,
        List<String> roles,
        String status,
        boolean isDemo,
        int lessonsRead,
        GamePlayer game,
        Instant lastActivityAt) {

    public PlayerFollowUp {
        roles = List.copyOf(roles);
    }

    /** La plus récente de deux dates, l'une ou l'autre pouvant manquer. */
    public static Instant latest(Instant first, Instant second) {
        if (first == null) {
            return second;
        }
        return second == null || first.isAfter(second) ? first : second;
    }

    /** Les plus récemment actifs d'abord, puis ceux qui n'ont rien fait, par pseudonyme. */
    public static final Comparator<PlayerFollowUp> MOST_RECENT_FIRST = Comparator.comparing(
                    PlayerFollowUp::lastActivityAt, Comparator.nullsLast(Comparator.<Instant>reverseOrder()))
            .thenComparing(PlayerFollowUp::displayName, String.CASE_INSENSITIVE_ORDER);
}

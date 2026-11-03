package tn.esprit.floorlight.challenges.infrastructure;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.challenges.domain.Challenge;
import tn.esprit.floorlight.challenges.domain.ChallengeCompletions;

/** Défis réussis en SQL (JDBC). */
@Repository
class JdbcChallengeCompletions implements ChallengeCompletions {

    private static final Set<String> KNOWN_CODES =
            Arrays.stream(Challenge.values()).map(Challenge::name).collect(Collectors.toUnmodifiableSet());

    private final JdbcClient jdbc;

    JdbcChallengeCompletions(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public Map<Challenge, Instant> findByUser(UUID userId) {
        Map<Challenge, Instant> completions = new EnumMap<>(Challenge.class);
        jdbc
                .sql("SELECT challenge_code, achieved_at FROM core.challenge_completions WHERE user_id = :userId")
                .param("userId", userId)
                .query((row, rowNumber) -> Map.entry(
                        row.getString("challenge_code"),
                        row.getObject("achieved_at", OffsetDateTime.class).toInstant()))
                .list()
                .stream()
                .filter(completion -> KNOWN_CODES.contains(completion.getKey()))
                .forEach(completion -> completions.put(Challenge.valueOf(completion.getKey()), completion.getValue()));
        return completions;
    }

    @Override
    public void record(UUID userId, Challenge challenge, Instant achievedAt, Instant recordedAt) {
        jdbc.sql("INSERT INTO core.challenge_completions (user_id, challenge_code, achieved_at, recorded_at)"
                        + " VALUES (:userId, :code, :achievedAt, :recordedAt) ON CONFLICT DO NOTHING")
                .param("userId", userId)
                .param("code", challenge.name())
                .param("achievedAt", achievedAt.atOffset(ZoneOffset.UTC))
                .param("recordedAt", recordedAt.atOffset(ZoneOffset.UTC))
                .update();
    }
}

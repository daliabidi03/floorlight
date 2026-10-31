package tn.esprit.floorlight.jobs.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tn.esprit.floorlight.jobs.domain.JobEvent;
import tools.jackson.databind.json.JsonMapper;

class JobEventParserTest {

    private static final UUID JOB = UUID.fromString("7f3c6a8e-0b1d-4c2e-9a5f-1e2d3c4b5a69");
    private static final UUID OWNER = UUID.fromString("0f1e2d3c-4b5a-4968-8776-655443322110");
    private static final UUID RESULT = UUID.fromString("a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d");

    private final JobEventParser parser =
            new JobEventParser(JsonMapper.builder().build());

    @Test
    void readsTheMessageOfLibsJobs() {
        JobEvent event = parser.parse("""
                {"service": "market-engine", "jobId": "%s", "ownerId": "%s", "kind": "backtest",
                 "status": "SUCCEEDED", "progress": 100, "message": "Terminé", "resultId": "%s"}
                """.formatted(JOB, OWNER, RESULT));

        assertThat(event)
                .isEqualTo(new JobEvent("market-engine", JOB, OWNER, "backtest", "SUCCEEDED", 100, "Terminé", RESULT));
    }

    @Test
    void aRunningJobHasNoResultYet() {
        JobEvent event = parser.parse("""
                {"service": "market-engine", "jobId": "%s", "ownerId": "%s", "kind": "backtest",
                 "status": "RUNNING", "progress": 40, "message": "Stratégie 2 sur 4", "resultId": null}
                """.formatted(JOB, OWNER));

        assertThat(event.resultId()).isNull();
        assertThat(event.progress()).isEqualTo(40);
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "pas du json",
                "{\"service\": \"market-engine\"}",
                "{\"service\": \"m\", \"jobId\": \"x\", \"ownerId\": \"y\", \"kind\": \"k\", \"status\": \"s\","
                        + " \"progress\": 1, \"message\": \"m\"}",
                "{\"service\": \"m\", \"jobId\": \"7f3c6a8e-0b1d-4c2e-9a5f-1e2d3c4b5a69\","
                        + " \"ownerId\": \"0f1e2d3c-4b5a-4968-8776-655443322110\", \"kind\": \"k\", \"status\": \"s\","
                        + " \"progress\": 140, \"message\": \"m\"}"
            })
    void anUnreadableMessageIsRefused(String message) {
        assertThatThrownBy(() -> parser.parse(message)).isInstanceOf(IllegalArgumentException.class);
    }
}

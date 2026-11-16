package tn.esprit.floorlight.learning.replay;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import tn.esprit.floorlight.learning.domain.DaliPrompt;

/** Le modèle joué (EXT-120), sur un petit enregistrement écrit pour ce test. */
class RecordedDaliWriterTest {

    private static DaliPrompt.Request request(String stage, String question, String livePrice) {
        return new DaliPrompt.Request("Règles", "Prix " + livePrice + " — " + question, true, 900, stage, question);
    }

    @Test
    void eachRequestGetsItsRecordedAnswerInOrderEvenWhenALiveValueChanged(@TempDir Path folder) throws IOException {
        Path recording = folder.resolve("reponses.jsonl");
        Files.writeString(recording, """
                {"stage":"understanding","question":"et le stop ?","answer":"premier"}
                {"stage":"understanding","question":"et le stop ?","answer":"second"}
                {"stage":"answer","question":"et le stop ?","answer":"réponse"}
                """);
        RecordedDaliWriter writer = RecordedDaliWriter.from(recording);

        // Le prix de l'écran a changé depuis l'enregistrement : la réponse se retrouve quand même
        assertThat(writer.write(request("understanding", "et le stop ?", "101,20")))
                .contains("premier");
        assertThat(writer.write(request("answer", "et le stop ?", "99,80"))).contains("réponse");
        assertThat(writer.write(request("understanding", "et le stop ?", "100,00")))
                .contains("second");
        assertThat(writer.missing()).isEmpty();
    }

    @Test
    void aRequestThatWasNeverRecordedIsCountedAsMissing(@TempDir Path folder) throws IOException {
        Path recording = folder.resolve("reponses.jsonl");
        Files.writeString(recording, "{\"stage\":\"answer\",\"question\":\"a\",\"answer\":\"b\"}\n");
        RecordedDaliWriter writer = RecordedDaliWriter.from(recording);

        assertThat(writer.write(request("understanding", "nouvelle question", "1")))
                .isEmpty();
        assertThat(writer.missing()).containsExactly("understanding : nouvelle question");
    }
}

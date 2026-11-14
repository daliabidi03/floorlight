package tn.esprit.floorlight.learning.infrastructure;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import tn.esprit.floorlight.learning.domain.DaliPrompt;
import tools.jackson.databind.json.JsonMapper;

/**
 * L'enregistrement des réponses du modèle pendant la mesure finale (EXT-120, ADR-084 D6) : une ligne
 * JSON par réponse — l'étape, la question, le modèle, la durée, l'empreinte du prompt et la réponse.
 * Allumé seulement par {@code DALI_MODEL_RECORD_FILE}, le soir de la mesure, sur des conversations
 * de test. Ni la clé, ni le prompt entier : son empreinte suffit à savoir s'il a changé.
 */
final class DaliModelRecording {

    private final Path file;
    private final JsonMapper json = JsonMapper.builder().build();

    private DaliModelRecording(Path file) {
        this.file = file;
    }

    /** Éteint sans fichier : rien n'est écrit. */
    static DaliModelRecording to(String file) {
        return new DaliModelRecording(file == null || file.isBlank() ? null : Path.of(file));
    }

    boolean isOn() {
        return file != null;
    }

    synchronized void keep(DaliPrompt.Request request, String model, Duration duration, String answer) {
        if (!isOn()) {
            return;
        }
        Map<String, Object> line = new LinkedHashMap<>();
        line.put("stage", request.stage());
        line.put("question", request.question());
        line.put("model", model);
        line.put("durationMs", duration.toMillis());
        line.put("promptSha256", fingerprintOf(request));
        line.put("answer", answer);
        try {
            Files.writeString(
                    file,
                    json.writeValueAsString(line) + "\n",
                    StandardCharsets.UTF_8,
                    StandardOpenOption.CREATE,
                    StandardOpenOption.APPEND);
        } catch (IOException failure) {
            throw new UncheckedIOException("enregistrement de la mesure de Dali impossible : " + file, failure);
        }
    }

    /** L'empreinte SHA-256 de ce qui part au modèle : consigne, message, mode JSON et place. */
    static String fingerprintOf(DaliPrompt.Request request) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            String sent = request.system() + "\u0000" + request.user() + "\u0000" + request.isJson() + "\u0000"
                    + request.maxTokens();
            return HexFormat.of().formatHex(digest.digest(sent.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException missing) {
            throw new IllegalStateException("SHA-256 est toujours présent dans le JDK", missing);
        }
    }
}

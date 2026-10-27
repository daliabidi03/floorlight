package tn.esprit.floorlight.audit.domain;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.HexFormat;
import java.util.Map;
import java.util.TreeMap;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * Scellement des lignes du journal d'audit par HMAC-SHA256 (EXT-07, ADR-005 §5).
 *
 * <p>Pourquoi un HMAC et pas un simple SHA-256 : avec un SHA-256, quelqu'un qui peut écrire dans la
 * base pourrait modifier une ligne puis recalculer toutes les empreintes suivantes. Le HMAC dépend
 * d'une clé secrète gardée hors de la base : sans elle, impossible de produire une empreinte valide.
 *
 * <p>Contenu scellé : chaque champ est écrit sous la forme {@code longueur:valeur;} (un champ absent
 * s'écrit {@code -1;}). Cette écriture est sans ambiguïté : « ab » + « c » ne peut pas se confondre
 * avec « a » + « bc », contrairement à une simple concaténation.
 */
public final class AuditChain {

    /** Empreinte « précédente » de la toute première ligne. */
    public static final String GENESIS_HASH = "0".repeat(64);

    private static final String ALGORITHM = "HmacSHA256";
    private static final int MIN_KEY_LENGTH_BYTES = 32;

    private final SecretKeySpec key;

    public AuditChain(byte[] keyBytes) {
        if (keyBytes.length < MIN_KEY_LENGTH_BYTES) {
            throw new IllegalArgumentException("La clé de la chaîne d'audit doit contenir au moins 32 octets");
        }
        this.key = new SecretKeySpec(keyBytes, ALGORITHM);
    }

    /** Renvoie la ligne accrochée à la précédente : {@code previousHash} et {@code hash} renseignés. */
    public AuditEntry seal(AuditEntry entry, String previousHash) {
        AuditEntry linked = entry.withChain(previousHash, null);
        return linked.withChain(previousHash, hashOf(linked));
    }

    /** Empreinte attendue d'une ligne, recalculée à partir de son contenu et de {@code previousHash}. */
    public String hashOf(AuditEntry entry) {
        try {
            Mac mac = Mac.getInstance(ALGORITHM);
            mac.init(key);
            return HexFormat.of().formatHex(mac.doFinal(canonicalContent(entry).getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("HMAC-SHA256 indisponible", exception);
        }
    }

    static String canonicalContent(AuditEntry entry) {
        StringBuilder content = new StringBuilder();
        append(content, entry.occurredAt().toString());
        append(content, entry.actorId() == null ? null : entry.actorId().toString());
        append(content, entry.actorRoles());
        append(content, entry.action());
        append(content, entry.targetType());
        append(content, entry.targetId());
        Map<String, String> sortedDetails = new TreeMap<>(entry.details());
        append(content, String.valueOf(sortedDetails.size()));
        sortedDetails.forEach((name, value) -> {
            append(content, name);
            append(content, value);
        });
        append(content, entry.correlationId());
        append(content, entry.previousHash());
        return content.toString();
    }

    private static void append(StringBuilder content, String value) {
        if (value == null) {
            content.append("-1;");
        } else {
            content.append(value.length()).append(':').append(value).append(';');
        }
    }
}

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.SecureRandom;
import java.security.spec.ECGenParameterSpec;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

/**
 * Clés de sécurité de core-api (ADR-005 §3), générées par « task env ».
 *
 * <p>Lit le fichier .env sur l'entrée standard et écrit sur la sortie standard seulement les lignes
 * des clés qui manquent ; « task env » les ajoute à la fin de .env. Une clé déjà présente n'est
 * jamais remplacée et aucune clé n'est affichée : le résumé (noms seulement) part sur la sortie
 * d'erreur. Lancé dans le conteneur JDK du build de core-api, pour que Docker suffise sur toutes les
 * machines (macOS, Linux, Windows).
 *
 * <p>Usage : {@code java GenerateSecrets.java < .env >> .env}
 */
public class GenerateSecrets {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final int SECRET_KEY_BYTES = 32;
    private static final List<String> SYMMETRIC_KEYS = List.of(
            // Chiffrement AES-256-GCM des champs sensibles : exactement 32 octets
            "FIELD_ENCRYPTION_KEY",
            // HMAC-SHA256 de l'e-mail normalisé (recherche sans déchiffrer)
            "EMAIL_LOOKUP_KEY",
            // HMAC-SHA256 de la chaîne du journal d'audit
            "AUDIT_CHAIN_KEY",
            // Jeton de service des appels internes entre services (ADR-002 D10, ADR-007 D12)
            "INTERNAL_API_TOKEN",
            // Secret du client de Floorlight chez le faux fournisseur OIDC local (ADR-051 D5)
            "OIDC_TEST_CLIENT_SECRET");
    private static final String JWT_SIGNING_KEY = "JWT_SIGNING_KEY";
    private static final String JWT_PUBLIC_KEY = "JWT_PUBLIC_KEY";

    public static void main(String[] args) throws IOException, GeneralSecurityException {
        Map<String, String> existing = readEnv();
        List<String> emptyKeys = existing.entrySet().stream()
                .filter(entry -> isManagedKey(entry.getKey()) && entry.getValue().isEmpty())
                .map(Map.Entry::getKey)
                .toList();
        if (!emptyKeys.isEmpty()) {
            fail("Ligne(s) vide(s) dans .env : " + String.join(", ", emptyKeys)
                    + ". Supprimez-les, puis relancez « task env » pour les générer.");
        }

        Map<String, String> generated = new LinkedHashMap<>();
        for (String name : SYMMETRIC_KEYS) {
            addIfMissing(existing, generated, name, () -> randomKey(SECRET_KEY_BYTES));
        }
        // Jeton d'accès ES256 : la paire est créée d'un coup, la clé publique correspond toujours à la privée
        boolean hasPrivateKey = existing.containsKey(JWT_SIGNING_KEY);
        if (hasPrivateKey != existing.containsKey(JWT_PUBLIC_KEY)) {
            fail(JWT_SIGNING_KEY + " et " + JWT_PUBLIC_KEY + " vont ensemble : une seule est dans .env."
                    + " Supprimez l'autre ligne, puis relancez « task env » pour régénérer la paire.");
        }
        if (!hasPrivateKey) {
            KeyPair keyPair = ecP256KeyPair();
            generated.put(JWT_SIGNING_KEY, base64(keyPair.getPrivate().getEncoded())); // PKCS#8
            generated.put(JWT_PUBLIC_KEY, base64(keyPair.getPublic().getEncoded())); // X.509
        }

        if (generated.isEmpty()) {
            System.err.println("Clés de sécurité : toutes déjà présentes dans .env.");
            return;
        }
        System.out.println();
        System.out.println("# Clés de sécurité générées par « task env » (ADR-005 §3) : ne jamais les commiter.");
        generated.forEach((name, value) -> System.out.println(name + "=" + value));
        System.err.println("Clés de sécurité ajoutées à .env : " + String.join(", ", generated.keySet()) + ".");
    }

    private static boolean isManagedKey(String name) {
        return SYMMETRIC_KEYS.contains(name) || name.equals(JWT_SIGNING_KEY) || name.equals(JWT_PUBLIC_KEY);
    }

    /** Variables de .env (lignes « NOM=valeur ») ; commentaires et lignes vides ignorés. */
    private static Map<String, String> readEnv() throws IOException {
        Map<String, String> variables = new LinkedHashMap<>();
        try (BufferedReader input = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8))) {
            for (String line : input.lines().toList()) {
                String trimmed = line.strip();
                int equalsSign = trimmed.indexOf('=');
                if (trimmed.isEmpty() || trimmed.startsWith("#") || equalsSign <= 0) {
                    continue;
                }
                variables.put(trimmed.substring(0, equalsSign).strip(), trimmed.substring(equalsSign + 1).strip());
            }
        }
        return variables;
    }

    private static void addIfMissing(
            Map<String, String> existing, Map<String, String> generated, String name, Supplier<String> value) {
        if (!existing.containsKey(name)) {
            generated.put(name, value.get());
        }
    }

    private static String randomKey(int byteCount) {
        byte[] bytes = new byte[byteCount];
        RANDOM.nextBytes(bytes);
        return base64(bytes);
    }

    private static KeyPair ecP256KeyPair() throws GeneralSecurityException {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("EC");
        generator.initialize(new ECGenParameterSpec("secp256r1"), RANDOM);
        return generator.generateKeyPair();
    }

    private static String base64(byte[] bytes) {
        return Base64.getEncoder().encodeToString(bytes);
    }

    private static void fail(String message) {
        System.err.println(message);
        System.exit(1);
    }
}

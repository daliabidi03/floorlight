package tn.esprit.floorlight.learning.domain;

import java.net.URI;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Le fournisseur du modèle de rédaction de Dali, tel que l'écran le nomme avant la première
 * question (AUD-25, ADR-107 D11) : une question part chez lui. Lu dans l'adresse configurée,
 * jamais dans la clé.
 *
 * @param name le nom du fournisseur (« Groq ») ou, inconnu, l'hôte de son adresse
 * @param isExternal faux pour un modèle installé sur ce poste (Ollama) : la question ne quitte pas la machine
 */
public record DaliModelProvider(String name, boolean isExternal) {

    /** Les fournisseurs dont l'API est compatible OpenAI, par hôte. */
    private static final Map<String, String> KNOWN_PROVIDERS = Map.of(
            "api.groq.com", "Groq",
            "api.openai.com", "OpenAI",
            "api.mistral.ai", "Mistral AI",
            "openrouter.ai", "OpenRouter",
            "generativelanguage.googleapis.com", "Google",
            "api.anthropic.com", "Anthropic");

    private static final Set<String> LOCAL_HOSTS = Set.of("localhost", "127.0.0.1", "[::1]", "host.docker.internal");

    /** Une adresse configurée mais illisible : on ne sait pas où part la question, on la dit externe. */
    static final DaliModelProvider UNREADABLE = new DaliModelProvider("un fournisseur non reconnu", true);

    /** Le fournisseur d'une adresse configurée ; vide seulement si aucune adresse n'est configurée. */
    public static Optional<DaliModelProvider> ofBaseUrl(String baseUrl) {
        if (baseUrl == null || baseUrl.isBlank()) {
            return Optional.empty();
        }
        String host;
        try {
            host = URI.create(baseUrl.strip()).getHost();
        } catch (IllegalArgumentException unreadable) {
            return Optional.of(UNREADABLE);
        }
        if (host == null) {
            return Optional.of(UNREADABLE);
        }
        String lowerHost = host.toLowerCase(Locale.ROOT);
        boolean isLocal = LOCAL_HOSTS.contains(lowerHost) || lowerHost.endsWith(".local");
        return Optional.of(new DaliModelProvider(KNOWN_PROVIDERS.getOrDefault(lowerHost, lowerHost), !isLocal));
    }
}

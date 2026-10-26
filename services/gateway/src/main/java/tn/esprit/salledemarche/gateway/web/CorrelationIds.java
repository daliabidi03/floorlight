package tn.esprit.salledemarche.gateway.web;

import java.util.UUID;
import java.util.regex.Pattern;

/** Règle commune à tous les services : garder un identifiant reçu s'il est sûr, sinon en créer un. */
public final class CorrelationIds {

    public static final String HEADER = "X-Correlation-Id";

    /** Lettres, chiffres et tirets uniquement : un identifiant reçu ne peut pas falsifier les logs. */
    private static final Pattern SAFE_IDENTIFIER = Pattern.compile("[A-Za-z0-9-]{1,64}");

    private CorrelationIds() {}

    public static String resolve(String received) {
        if (received != null && SAFE_IDENTIFIER.matcher(received).matches()) {
            return received;
        }
        return UUID.randomUUID().toString();
    }
}

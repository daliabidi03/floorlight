package tn.esprit.floorlight.shared;

import org.slf4j.MDC;

/** Correlation-id de la requête en cours (NFR-05), placé dans le MDC par le filtre HTTP. */
public final class RequestCorrelation {

    public static final String MDC_KEY = "correlationId";

    private RequestCorrelation() {}

    /** Identifiant de la requête en cours, ou {@code null} hors requête HTTP (ex. tâche planifiée). */
    public static String currentId() {
        return MDC.get(MDC_KEY);
    }
}

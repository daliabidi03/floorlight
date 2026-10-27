package tn.esprit.floorlight.shared.infrastructure.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.UUID;
import java.util.regex.Pattern;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import tn.esprit.floorlight.shared.RequestCorrelation;

/**
 * Identifiant de corrélation de bout en bout (NFR-05, ADR-002 D11). Le gateway le crée ; ce filtre
 * le relit, le place dans le MDC (il apparaît donc dans chaque ligne de log JSON) et le renvoie
 * dans la réponse.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class CorrelationIdFilter extends OncePerRequestFilter {

    public static final String HEADER = "X-Correlation-Id";
    public static final String MDC_KEY = RequestCorrelation.MDC_KEY;

    /** Lettres, chiffres et tirets uniquement : un identifiant reçu ne peut pas falsifier les logs. */
    private static final Pattern SAFE_IDENTIFIER = Pattern.compile("[A-Za-z0-9-]{1,64}");

    static String resolve(String received) {
        if (received != null && SAFE_IDENTIFIER.matcher(received).matches()) {
            return received;
        }
        return UUID.randomUUID().toString();
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String correlationId = resolve(request.getHeader(HEADER));
        MDC.put(MDC_KEY, correlationId);
        response.setHeader(HEADER, correlationId);
        try {
            chain.doFilter(request, response);
        } finally {
            MDC.remove(MDC_KEY);
        }
    }
}

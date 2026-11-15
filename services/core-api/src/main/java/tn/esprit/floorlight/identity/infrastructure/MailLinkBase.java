package tn.esprit.floorlight.identity.infrastructure;

import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * L'adresse devant les liens d'un e-mail (demande du 14/11/2026, ADR-075) : celle de la page d'où
 * part la demande (le site local ou son tunnel), lue dans l'en-tête {@code X-Floorlight-Page-Origin}
 * que l'interface envoie avec chaque requête, si elle fait partie des adresses permises
 * ({@code APP_ADDITIONAL_PUBLIC_URLS}) ; sinon {@code APP_PUBLIC_URL}. Une adresse quelconque ne
 * peut donc pas servir à envoyer quelqu'un ailleurs. Hors d'une requête : l'adresse par défaut.
 */
@Component
class MailLinkBase {

    static final String PAGE_ORIGIN = "X-Floorlight-Page-Origin";

    private final String defaultUrl;
    private final List<String> allowed;

    MailLinkBase(MailProperties mail, OidcProperties oidc) {
        this.defaultUrl = withoutTrailingSlash(mail.publicUrl());
        this.allowed = oidc.additionalRedirectBaseUrls();
    }

    /** L'adresse de la page qui a demandé l'e-mail si elle est permise, sinon l'adresse par défaut. */
    String current() {
        return Optional.ofNullable(RequestContextHolder.getRequestAttributes())
                .filter(ServletRequestAttributes.class::isInstance)
                .map(attributes -> ((ServletRequestAttributes) attributes).getRequest())
                .map(MailLinkBase::pageOriginOf)
                .filter(allowed::contains)
                .orElse(defaultUrl);
    }

    private static String pageOriginOf(HttpServletRequest request) {
        String origin = request.getHeader(PAGE_ORIGIN);
        return origin == null ? null : withoutTrailingSlash(origin.strip());
    }

    private static String withoutTrailingSlash(String url) {
        return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }
}

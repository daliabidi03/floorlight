package tn.esprit.floorlight.shared.infrastructure.web;

import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.RequestCorrelation;

/**
 * Traduit les erreurs en réponses Problem Details (RFC 9457) : un statut, un titre et un message en
 * français, un {@code code} stable pour l'interface, et le correlation-id pour retrouver les logs.
 * Aucune trace technique n'est renvoyée au navigateur.
 */
@RestControllerAdvice
public class ApiExceptionHandler extends ResponseEntityExceptionHandler {

    private static final Logger LOGGER = LoggerFactory.getLogger(ApiExceptionHandler.class);
    private static final String ROLE_PREFIX = "ROLE_";

    private final ApplicationEventPublisher events;

    public ApiExceptionHandler(ApplicationEventPublisher events) {
        this.events = events;
    }

    /** Construit une réponse Problem Details ; utilisé aussi par les gestionnaires de Spring Security. */
    public static ProblemDetail problem(HttpStatus status, String code, String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setTitle(titleOf(status));
        problem.setProperty("code", code);
        String correlationId = RequestCorrelation.currentId();
        if (correlationId != null) {
            problem.setProperty("correlationId", correlationId);
        }
        return problem;
    }

    private static String titleOf(HttpStatusCode status) {
        return switch (status.value()) {
            case 400 -> "Requête invalide";
            case 401 -> "Non authentifié";
            case 403 -> "Accès refusé";
            case 404 -> "Introuvable";
            case 405 -> "Méthode non autorisée";
            case 409 -> "Conflit";
            case 415 -> "Format non pris en charge";
            case 422 -> "Règle métier non respectée";
            case 429 -> "Trop de requêtes";
            case 503 -> "Service indisponible";
            default -> status.is5xxServerError() ? "Erreur interne" : "Erreur";
        };
    }

    private static HttpStatus statusOf(BusinessException.Kind kind) {
        return switch (kind) {
            case INVALID_REQUEST -> HttpStatus.BAD_REQUEST;
            case AUTHENTICATION_FAILED -> HttpStatus.UNAUTHORIZED;
            case FORBIDDEN -> HttpStatus.FORBIDDEN;
            case NOT_FOUND -> HttpStatus.NOT_FOUND;
            case CONFLICT -> HttpStatus.CONFLICT;
            case RULE_VIOLATION -> HttpStatus.UNPROCESSABLE_CONTENT;
            case UNAVAILABLE -> HttpStatus.SERVICE_UNAVAILABLE;
        };
    }

    @ExceptionHandler(BusinessException.class)
    ResponseEntity<ProblemDetail> handleBusinessException(BusinessException exception) {
        HttpStatus status = statusOf(exception.kind());
        ProblemDetail problem = problem(status, exception.code(), exception.getMessage());
        if (!exception.violations().isEmpty()) {
            problem.setProperty("violations", exception.violations());
        }
        return ResponseEntity.status(status).body(problem);
    }

    /** Jeton absent, expiré ou invalide : 401, avec l'en-tête attendu par la RFC 6750. */
    @ExceptionHandler(AuthenticationException.class)
    ResponseEntity<ProblemDetail> handleAuthenticationFailure() {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .header(HttpHeaders.WWW_AUTHENTICATE, "Bearer")
                .body(problem(
                        HttpStatus.UNAUTHORIZED,
                        "UNAUTHENTICATED",
                        "Jeton d'accès absent, expiré ou invalide. Reconnectez-vous."));
    }

    /** Refus d'une permission ({@code @PreAuthorize}) : 403, et l'essai est inscrit au journal d'audit. */
    @ExceptionHandler(AccessDeniedException.class)
    ResponseEntity<ProblemDetail> handleAccessDenied(HttpServletRequest request) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        UUID actorId = actorIdOf(authentication);
        events.publishEvent(new AuditableAction(
                actorId,
                rolesOf(authentication),
                AuditAction.ACCESS_DENIED,
                "ENDPOINT",
                request.getMethod() + " " + request.getRequestURI(),
                Map.of()));
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(problem(
                        HttpStatus.FORBIDDEN, "FORBIDDEN", "Vous n'avez pas la permission d'effectuer cette action."));
    }

    private static UUID actorIdOf(Authentication authentication) {
        if (authentication == null) {
            return null;
        }
        try {
            return UUID.fromString(authentication.getName());
        } catch (IllegalArgumentException exception) {
            return null;
        }
    }

    private static Set<String> rolesOf(Authentication authentication) {
        if (authentication == null) {
            return Set.of();
        }
        return authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .filter(authority -> authority != null && authority.startsWith(ROLE_PREFIX))
                .map(authority -> authority.substring(ROLE_PREFIX.length()))
                .collect(Collectors.toUnmodifiableSet());
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException exception, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        List<Map<String, String>> errors = exception.getBindingResult().getFieldErrors().stream()
                .map(error -> Map.of(
                        "field", error.getField(),
                        "message", String.valueOf(error.getDefaultMessage())))
                .toList();
        ProblemDetail problem =
                problem(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Certains champs sont invalides : corrigez-les.");
        problem.setProperty("errors", errors);
        return ResponseEntity.badRequest().body(problem);
    }

    @Override
    protected ResponseEntity<Object> handleHandlerMethodValidationException(
            HandlerMethodValidationException exception,
            HttpHeaders headers,
            HttpStatusCode status,
            WebRequest request) {
        return ResponseEntity.badRequest()
                .body(problem(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Un paramètre de la requête est invalide."));
    }

    @Override
    protected ResponseEntity<Object> handleHttpMessageNotReadable(
            HttpMessageNotReadableException exception, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        return ResponseEntity.badRequest()
                .body(problem(
                        HttpStatus.BAD_REQUEST,
                        "MALFORMED_REQUEST",
                        "Le corps de la requête est illisible ou mal formé (JSON attendu)."));
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    ResponseEntity<ProblemDetail> handleTypeMismatch(MethodArgumentTypeMismatchException exception) {
        return ResponseEntity.badRequest()
                .body(problem(
                        HttpStatus.BAD_REQUEST,
                        "VALIDATION_FAILED",
                        "Le paramètre « " + exception.getName() + " » a un format invalide."));
    }

    /** Erreurs standard de Spring MVC (404, 405, 415…) : même format, titre en français. */
    @Override
    protected ResponseEntity<Object> handleExceptionInternal(
            Exception exception, Object body, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        ProblemDetail problem = ProblemDetail.forStatus(status);
        problem.setTitle(titleOf(status));
        problem.setDetail(body instanceof ProblemDetail detail ? detail.getDetail() : exception.getMessage());
        problem.setProperty("code", "HTTP_" + status.value());
        String correlationId = RequestCorrelation.currentId();
        if (correlationId != null) {
            problem.setProperty("correlationId", correlationId);
        }
        return ResponseEntity.status(status).headers(headers).body(problem);
    }

    /** Deux écritures simultanées en conflit (ex. même e-mail inscrit deux fois au même instant). */
    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<ProblemDetail> handleConflict() {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(problem(
                        HttpStatus.CONFLICT,
                        "CONFLICT",
                        "Cette opération entre en conflit avec une autre : réessayez."));
    }

    /** Erreur imprévue : journalisée avec sa trace, jamais renvoyée au navigateur. */
    @ExceptionHandler(Exception.class)
    ResponseEntity<ProblemDetail> handleUnexpected(Exception exception) {
        LOGGER.error("Erreur inattendue", exception);
        return ResponseEntity.internalServerError()
                .body(
                        problem(
                                HttpStatus.INTERNAL_SERVER_ERROR,
                                "INTERNAL_ERROR",
                                "Une erreur inattendue s'est produite. Communiquez la référence de la requête à l'administrateur."));
    }
}

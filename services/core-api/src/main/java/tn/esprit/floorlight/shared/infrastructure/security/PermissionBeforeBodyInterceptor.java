package tn.esprit.floorlight.shared.infrastructure.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.lang.reflect.Method;
import org.springframework.context.ApplicationContext;
import org.springframework.security.authorization.AuthorizationDeniedException;
import org.springframework.security.authorization.AuthorizationResult;
import org.springframework.security.authorization.method.PreAuthorizeAuthorizationManager;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.util.SimpleMethodInvocation;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * La permission d'une route avant la lecture de son corps (AUD-14, ADR-107 D12) : la règle
 * {@code @PreAuthorize} de la méthode (ou de sa classe) est évaluée ici, avant la validation des
 * champs. Un rôle interdit reçoit 403, jamais 400 avec les noms des champs attendus.
 *
 * <p>Même règle, même gestionnaire que la sécurité des méthodes, qui la vérifie encore à l'appel :
 * aucune règle du projet ne lit un argument de la méthode (« #portfolioId »), les arguments vides
 * ne changent donc rien au verdict.
 */
class PermissionBeforeBodyInterceptor implements HandlerInterceptor {

    private final PreAuthorizeAuthorizationManager permissions = new PreAuthorizeAuthorizationManager();

    PermissionBeforeBodyInterceptor(ApplicationContext context) {
        permissions.setApplicationContext(context);
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (!(handler instanceof HandlerMethod route)) {
            return true;
        }
        Method method = route.getMethod();
        SimpleMethodInvocation call =
                new SimpleMethodInvocation(route.getBean(), method, new Object[method.getParameterCount()]);
        AuthorizationResult verdict =
                permissions.authorize(() -> SecurityContextHolder.getContext().getAuthentication(), call);
        if (verdict != null && !verdict.isGranted()) {
            throw new AuthorizationDeniedException("Accès refusé", verdict);
        }
        return true;
    }
}

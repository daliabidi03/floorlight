package tn.esprit.floorlight.shared.infrastructure.security;

import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Branche le contrôle de permission avant la lecture du corps sur toutes les routes (AUD-14). */
@Configuration
class PermissionBeforeBodyConfiguration implements WebMvcConfigurer {

    private final ApplicationContext context;

    PermissionBeforeBodyConfiguration(ApplicationContext context) {
        this.context = context;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new PermissionBeforeBodyInterceptor(context));
    }
}

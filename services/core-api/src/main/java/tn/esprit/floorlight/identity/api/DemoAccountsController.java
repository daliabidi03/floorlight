package tn.esprit.floorlight.identity.api;

import io.swagger.v3.oas.annotations.Hidden;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.identity.application.DemoAccountsService;

/**
 * Création des comptes de démonstration par {@code task seed} (ADR-005 §7). Cette route n'existe
 * qu'en développement ({@code APP_ENV=development}) et n'est jamais routée par le gateway.
 */
@RestController
@Hidden
@ConditionalOnProperty(name = "floorlight.platform.environment", havingValue = "development")
public class DemoAccountsController {

    private final DemoAccountsService demoAccountsService;
    private final String demoAccountsPassword;

    public DemoAccountsController(
            DemoAccountsService demoAccountsService,
            @Value("${floorlight.demo.accounts-password:}") String demoAccountsPassword) {
        this.demoAccountsService = demoAccountsService;
        this.demoAccountsPassword = demoAccountsPassword;
    }

    @PostMapping("/internal/v1/demo-accounts")
    public Map<String, List<String>> createDemoAccounts() {
        List<String> created = demoAccountsService.createMissingDemoAccounts(demoAccountsPassword);
        List<String> all = DemoAccountsService.DEMO_ACCOUNTS.stream()
                .map(DemoAccountsService.DemoAccount::email)
                .toList();
        return Map.of("created", created, "accounts", all);
    }
}

package tn.esprit.floorlight.portfolio.api;

import io.swagger.v3.oas.annotations.Hidden;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.portfolio.application.PortfolioService;
import tn.esprit.floorlight.portfolio.application.PortfolioService.ExamplePortfolio;

/**
 * Portefeuilles d'exemple de {@code task seed} (EXT-28, ADR-045). Comme la création des comptes de
 * démonstration (ADR-005 §7), cette route n'existe qu'en développement ({@code APP_ENV=development})
 * et n'est jamais routée par le gateway. Les ordres sont ensuite passés par l'API publique, au nom
 * du titulaire, avec toutes les règles du trading.
 */
@RestController
@Hidden
@ConditionalOnProperty(name = "floorlight.platform.environment", havingValue = "development")
public class ExamplePortfoliosController {

    public record ExamplePortfolioRequest(@NotNull UUID ownerId) {}

    public record ExamplePortfolioResponse(UUID portfolioId, boolean isNew) {}

    private final PortfolioService portfolioService;

    public ExamplePortfoliosController(PortfolioService portfolioService) {
        this.portfolioService = portfolioService;
    }

    @PostMapping("/internal/v1/example-portfolios")
    public ExamplePortfolioResponse openExample(@Valid @RequestBody ExamplePortfolioRequest request) {
        ExamplePortfolio example = portfolioService.openExample(request.ownerId());
        return new ExamplePortfolioResponse(example.summary().id(), example.isNew());
    }
}

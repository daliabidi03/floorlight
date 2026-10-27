package tn.esprit.floorlight.identity.api;

import io.swagger.v3.oas.annotations.Hidden;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.identity.application.SigningKeysService;

/**
 * Clé publique de signature des jetons (JWKS), lue par le gateway et les services Python pour vérifier
 * les jetons. Route interne : joignable seulement sur le réseau Docker, jamais routée par le gateway.
 */
@RestController
@Hidden
public class JwksController {

    private final SigningKeysService signingKeysService;

    public JwksController(SigningKeysService signingKeysService) {
        this.signingKeysService = signingKeysService;
    }

    @GetMapping("/internal/v1/auth/jwks")
    public Map<String, Object> jwks() {
        return signingKeysService.publicJwks();
    }
}

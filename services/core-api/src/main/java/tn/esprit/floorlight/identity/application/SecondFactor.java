package tn.esprit.floorlight.identity.application;

import java.time.Instant;
import java.util.OptionalLong;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.identity.domain.Base32;
import tn.esprit.floorlight.identity.domain.Totp;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.shared.SensitiveText;

/** Vérification d'un code de double authentification, avec protection contre le rejeu. */
@Component
class SecondFactor {

    /** Vrai si le code correspond au secret actif du compte et n'a jamais servi. */
    boolean accepts(UserAccount user, String code, Instant now) {
        if (!user.isTotpEnabled()) {
            return false;
        }
        byte[] secret =
                Base32.decode(user.totpSecret().map(SensitiveText::value).orElseThrow());
        OptionalLong timeStep = Totp.matchingTimeStep(secret, code, now);
        return timeStep.isPresent() && user.acceptTotpTimeStep(timeStep.getAsLong());
    }
}

package tn.esprit.floorlight.gateway.ratelimit;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Quotas de requêtes (ADR-005 §6). Valeurs dans application.yml.
 *
 * @param auth routes d'authentification, par adresse IP (contre les essais de mots de passe en masse)
 * @param api toutes les autres routes, par utilisateur, ou par adresse IP sans jeton
 */
@ConfigurationProperties("floorlight.rate-limit")
public record RateLimitProperties(Quota auth, Quota api) {

    /**
     * Seau à jetons : il contient au plus {@code burstCapacity} jetons, en regagne {@code
     * replenishRate} par seconde, et chaque requête en consomme {@code requestedTokens}. Débit
     * durable = replenishRate / requestedTokens requêtes par seconde ; rafale = burstCapacity /
     * requestedTokens requêtes.
     */
    public record Quota(int replenishRate, long burstCapacity, int requestedTokens) {

        /** Refuse de démarrer avec un quota qui bloquerait tout ou ne se rechargerait jamais. */
        public Quota {
            if (replenishRate < 1 || requestedTokens < 1 || burstCapacity < requestedTokens) {
                throw new IllegalArgumentException(
                        "Quota invalide : replenishRate et requestedTokens doivent valoir au moins 1, "
                                + "et burstCapacity au moins requestedTokens.");
            }
        }
    }
}

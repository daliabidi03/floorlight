package tn.esprit.floorlight.demo.domain;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;

/**
 * Profils des clients de démonstration (ADR-017). Chaque profil fixe la fréquence de ses
 * décisions, la taille de ses positions, ses classes d'actifs, ses types d'ordres et ses
 * protections ; le hasard (graine fixe) fait le reste.
 *
 * @param actionProbability probabilité d'agir un jour de bourse donné
 * @param capitalRange capital de départ de chaque portefeuille, de … à …, dans sa devise
 * @param positionShare part de la valeur du portefeuille engagée par un achat, de … à …
 * @param sellProbability probabilité qu'une décision soit une vente, quand une position existe
 * @param orderTypeWeights poids des ordres au marché, limite, stop et stop-limite
 * @param protectionProbability probabilité de protéger un achat (stop-loss, take-profit, suiveur)
 * @param currencies devises des portefeuilles du client, le premier toujours ouvert : des clients
 *     tunisiens tiennent leurs comptes en dinars et achètent en euros ou en dollars, convertis au
 *     cours réel (paires USD/TND et EUR/TND de l'historique)
 */
public enum DemoProfile {
    PRUDENT(
            "Prudent",
            0.08,
            range("50000", "200000"),
            range("0.04", "0.08"),
            0.25,
            new int[] {4, 5, 1, 0},
            0.7,
            Set.of("EQUITY", "BOND"),
            List.of("EUR", "TND")),
    // « Dynamique » : « Actif » se lisait comme le statut d'un apprenant (EXT-242)
    ACTIVE(
            "Dynamique",
            0.45,
            range("20000", "100000"),
            range("0.05", "0.12"),
            0.45,
            new int[] {5, 3, 1, 1},
            0.3,
            Set.of("EQUITY", "COMMODITY"),
            List.of("USD")),
    BEGINNER(
            "Débutant",
            0.12,
            range("2000", "10000"),
            range("0.10", "0.30"),
            0.3,
            new int[] {9, 1, 0, 0},
            0.05,
            Set.of("EQUITY"),
            List.of("TND", "EUR")),
    SPECULATIVE(
            "Spéculatif",
            0.6,
            range("10000", "50000"),
            range("0.15", "0.35"),
            0.5,
            new int[] {4, 2, 3, 1},
            0.5,
            Set.of("EQUITY", "COMMODITY", "FOREX"),
            List.of("USD")),
    DIVERSIFIED(
            "Diversifié",
            0.1,
            range("50000", "150000"),
            range("0.04", "0.08"),
            0.4,
            new int[] {6, 4, 0, 0},
            0.2,
            Set.of("EQUITY", "BOND", "COMMODITY", "FOREX"),
            List.of("USD", "EUR", "TND"));

    private final String label;
    private final double actionProbability;
    private final BigDecimal[] capitalRange;
    private final BigDecimal[] positionShare;
    private final double sellProbability;
    private final int[] orderTypeWeights;
    private final double protectionProbability;
    private final Set<String> assetClasses;
    private final List<String> currencies;

    DemoProfile(
            String label,
            double actionProbability,
            BigDecimal[] capitalRange,
            BigDecimal[] positionShare,
            double sellProbability,
            int[] orderTypeWeights,
            double protectionProbability,
            Set<String> assetClasses,
            List<String> currencies) {
        this.label = label;
        this.actionProbability = actionProbability;
        this.capitalRange = capitalRange;
        this.positionShare = positionShare;
        this.sellProbability = sellProbability;
        this.orderTypeWeights = orderTypeWeights;
        this.protectionProbability = protectionProbability;
        this.assetClasses = assetClasses;
        this.currencies = currencies;
    }

    private static BigDecimal[] range(String from, String to) {
        return new BigDecimal[] {new BigDecimal(from), new BigDecimal(to)};
    }

    public String label() {
        return label;
    }

    public double actionProbability() {
        return actionProbability;
    }

    public BigDecimal minimumCapital() {
        return capitalRange[0];
    }

    public BigDecimal maximumCapital() {
        return capitalRange[1];
    }

    public BigDecimal minimumPositionShare() {
        return positionShare[0];
    }

    public BigDecimal maximumPositionShare() {
        return positionShare[1];
    }

    public double sellProbability() {
        return sellProbability;
    }

    /** Poids des types d'ordres, dans l'ordre : au marché, limite, stop, stop-limite. */
    public int[] orderTypeWeights() {
        return orderTypeWeights.clone();
    }

    public double protectionProbability() {
        return protectionProbability;
    }

    public Set<String> assetClasses() {
        return assetClasses;
    }

    public List<String> currencies() {
        return currencies;
    }
}

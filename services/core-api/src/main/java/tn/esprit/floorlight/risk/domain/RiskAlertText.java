package tn.esprit.floorlight.risk.domain;

import java.util.Optional;
import tn.esprit.floorlight.shared.NumberText;

/**
 * Ce qu'une alerte de risque dit au client, en langage simple (RSK-04) : la mesure face à la
 * limite, puis ce qu'il peut faire. Chiffres écrits à la française.
 */
public final class RiskAlertText {

    private RiskAlertText() {}

    /**
     * « AAPL : 65,2 % du portefeuille, au-delà du seuil de blocage de 60 %. » ; une alerte refermée
     * garde sa dernière mesure et le dit.
     */
    public static String message(RiskAlert alert) {
        String limit = "au-delà du seuil "
                + (alert.severity() == LimitSeverity.BLOCK ? "de blocage" : "d'avertissement") + " de "
                + NumberText.compactPercent(alert.threshold()) + ".";
        String share = NumberText.percent(alert.latestObserved(), 1) + " du portefeuille, ";
        String subject = alert.subject().orElse("");
        String sentence = switch (alert.kind()) {
            case MAX_POSITION_WEIGHT -> subject + " : " + share + limit;
            case MAX_ASSET_CLASS_WEIGHT ->
                LimitReasons.ASSET_CLASS_NAMES.getOrDefault(subject, subject) + " : " + share + limit;
            case MAX_CURRENCY_WEIGHT -> "Exposition en " + subject + " : " + share + limit;
            case MAX_SECTOR_WEIGHT -> "Secteur " + subject + " : " + share + limit;
            case MAX_ZONE_WEIGHT -> "Zone " + subject + " : " + share + limit;
            case MAX_DAILY_VAR ->
                "VaR " + NumberText.percent(LimitReasons.VAR_CONFIDENCE, 0) + " à 1 jour : "
                        + NumberText.percent(alert.latestObserved(), 2) + " de la valeur, " + limit;
        };
        return alert.isOpen() ? sentence : sentence + " Depuis, la part est repassée sous ce seuil.";
    }

    /** Ce que le client peut faire, tant que l'alerte est ouverte. */
    public static Optional<String> advice(RiskAlert alert) {
        if (!alert.isOpen()) {
            return Optional.empty();
        }
        boolean isBlocking = alert.severity() == LimitSeverity.BLOCK;
        String subject = alert.subject().orElse("");
        String advice = switch (alert.kind()) {
            case MAX_POSITION_WEIGHT ->
                isBlocking
                        ? "Tant qu'elle dépasse ce seuil, tout achat de " + subject
                                + " est refusé ; vendez-en une partie, ou relevez le seuil."
                        : "L'ordre reste possible ; vendez-en une partie, ou relevez le seuil si ce poids est voulu.";
            case MAX_ASSET_CLASS_WEIGHT ->
                isBlocking
                        ? "Tant qu'elle dépasse, un achat qui alourdit cette classe est refusé ;"
                                + " rééquilibrez vers d'autres classes d'actifs, ou relevez la limite."
                        : "Rééquilibrez vers d'autres classes d'actifs, ou relevez la limite.";
            case MAX_CURRENCY_WEIGHT ->
                isBlocking
                        ? "Tant qu'elle dépasse, un achat qui alourdit l'exposition en " + subject
                                + " est refusé ; réduisez ces positions, ou relevez la limite."
                        : "Réduisez les positions en " + subject + ", ou relevez la limite.";
            case MAX_SECTOR_WEIGHT, MAX_ZONE_WEIGHT ->
                isBlocking
                        ? "Tant qu'elle dépasse, un achat qui l'alourdit est refusé ; diversifiez vers d'autres "
                                + (alert.kind() == RiskLimitKind.MAX_SECTOR_WEIGHT ? "secteurs" : "zones")
                                + ", ou relevez la limite."
                        : "Diversifiez vers d'autres "
                                + (alert.kind() == RiskLimitKind.MAX_SECTOR_WEIGHT ? "secteurs" : "zones")
                                + ", ou relevez la limite.";
            case MAX_DAILY_VAR ->
                isBlocking
                        ? "Tant qu'elle dépasse, un ordre qui l'augmente est refusé ; réduisez les"
                                + " positions les plus volatiles, ou relevez la limite."
                        : "Réduisez les positions les plus volatiles, ou relevez la limite.";
        };
        return Optional.of(advice);
    }
}

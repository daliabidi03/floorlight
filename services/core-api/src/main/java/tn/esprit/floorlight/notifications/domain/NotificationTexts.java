package tn.esprit.floorlight.notifications.domain;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.util.Locale;
import java.util.UUID;

/**
 * Ce que dit chaque notification, en français, nombres au format fr-FR et devise toujours écrite
 * (CLAUDE.md §3). Des fonctions pures : un test relit chaque phrase.
 */
public final class NotificationTexts {

    private static final int MAX_PRICE_DECIMALS = 4;
    private static final int MAX_QUANTITY_DECIMALS = 6;
    private static final String MY_ANALYSES = "/my-analyses";

    private NotificationTexts() {}

    public static NotificationDraft orderExecuted(
            UUID userId,
            UUID portfolioId,
            boolean isBuy,
            BigDecimal quantity,
            String symbol,
            BigDecimal price,
            String currency) {
        String body = price == null
                ? quantityOf(quantity, symbol) + (isBuy ? " achetés." : " vendus.")
                : quantityOf(quantity, symbol) + (isBuy ? " achetés" : " vendus") + " au prix moyen de "
                        + amount(price, currency) + ".";
        return new NotificationDraft(
                userId,
                NotificationType.ORDER_EXECUTED,
                "Ordre exécuté : " + side(isBuy) + " de " + quantityOf(quantity, symbol),
                body,
                portfolioLink(portfolioId));
    }

    public static NotificationDraft orderRejected(
            UUID userId, UUID portfolioId, boolean isBuy, BigDecimal quantity, String symbol, String reason) {
        return new NotificationDraft(
                userId,
                NotificationType.ORDER_REJECTED,
                "Ordre rejeté : " + side(isBuy) + " de " + quantityOf(quantity, symbol),
                reason == null || reason.isBlank() ? "L'ordre n'a pas pu être exécuté." : reason,
                portfolioLink(portfolioId));
    }

    /**
     * @param trigger {@code STOP_LOSS}, {@code TAKE_PROFIT}, {@code TRAILING_STOP} (protection : une vente
     *     part au marché) ou {@code STOP} (ordre stop dont le seuil est atteint)
     */
    public static NotificationDraft stopTriggered(
            UUID userId,
            UUID portfolioId,
            String trigger,
            boolean isBuy,
            BigDecimal quantity,
            String symbol,
            BigDecimal price,
            String currency) {
        String name = switch (trigger) {
            case "STOP_LOSS" -> "Stop-loss";
            case "TAKE_PROFIT" -> "Take-profit";
            case "TRAILING_STOP" -> "Stop suiveur";
            default -> "Ordre stop";
        };
        String level = price == null ? "Le seuil est atteint" : "Le cours a atteint " + amount(price, currency);
        String body = "STOP".equals(trigger)
                ? level + " : l'ordre " + (isBuy ? "d'achat" : "de vente") + " de " + quantityOf(quantity, symbol)
                        + " est lancé."
                : level + " : la vente de " + quantityOf(quantity, symbol) + " part au marché.";
        return new NotificationDraft(
                userId,
                NotificationType.STOP_TRIGGERED,
                name + " déclenché sur " + symbol,
                body,
                portfolioLink(portfolioId));
    }

    public static NotificationDraft priceAlert(
            UUID userId, String symbol, boolean isAbove, BigDecimal threshold, BigDecimal price, String currency) {
        return new NotificationDraft(
                userId,
                NotificationType.PRICE_ALERT,
                "Alerte de prix : " + symbol + (isAbove ? " au-dessus de " : " au-dessous de ")
                        + amount(threshold, currency),
                "Le cours de " + symbol + " est à " + amount(price, currency) + ". L'alerte est maintenant éteinte.",
                "/markets/" + symbol);
    }

    public static NotificationDraft jobFinished(UUID userId, JobFamily family, boolean isSucceeded, String message) {
        String fallback = isSucceeded
                ? "Le résultat vous attend dans « Mes analyses »."
                : "Le calcul n'a pas abouti. Vous pouvez le relancer.";
        return new NotificationDraft(
                userId,
                NotificationType.JOB_FINISHED,
                family.label() + (isSucceeded ? " terminé" : " échoué"),
                message == null || message.isBlank() ? fallback : message,
                MY_ANALYSES);
    }

    /**
     * @param nextTitle le niveau suivant, désormais ouvert ; nul pour le dernier niveau
     */
    public static NotificationDraft gameLevelPassed(
            UUID userId, int position, String title, String score, String nextTitle) {
        String opened = nextTitle == null || nextTitle.isBlank()
                ? "C'était le dernier niveau de la Salle des jeux."
                : "Le niveau " + (position + 1) + ", « " + nextTitle + " », est ouvert.";
        String scored = score == null || score.isBlank() ? "" : "Score : " + score + ". ";
        return new NotificationDraft(
                userId,
                NotificationType.GAME_LEVEL,
                "Niveau " + position + " réussi : " + title,
                scored + opened,
                "/game-room");
    }

    public static NotificationDraft competitionResult(
            UUID userId, UUID competitionId, String title, int rank, int participants) {
        return new NotificationDraft(
                userId,
                NotificationType.COMPETITION_RESULT,
                "Concours terminé : « " + title + " »",
                "Vous finissez " + ordinal(rank) + " sur " + participants + ". Le classement final est figé.",
                "/arena/competitions/" + competitionId);
    }

    public static NotificationDraft newLogin(UUID userId, String device) {
        return new NotificationDraft(
                userId,
                NotificationType.SECURITY,
                "Nouvelle connexion à votre compte",
                "Depuis " + (device == null || device.isBlank() ? "un appareil inconnu" : device)
                        + ". Si ce n'est pas vous, changez votre mot de passe.",
                "/profile");
    }

    public static NotificationDraft totpChanged(UUID userId, boolean isEnabled) {
        return new NotificationDraft(
                userId,
                NotificationType.SECURITY,
                isEnabled ? "Double authentification activée" : "Double authentification désactivée",
                isEnabled
                        ? "Un code à 6 chiffres est maintenant demandé à chaque connexion."
                        : "Si ce n'est pas vous, changez votre mot de passe et réactivez-la.",
                "/profile");
    }

    public static NotificationDraft announcement(UUID userId, String title, String body) {
        return new NotificationDraft(userId, NotificationType.ANNOUNCEMENT, title, body, "/notifications");
    }

    /** « 1er », « 2e », « 3e »… */
    static String ordinal(int rank) {
        return rank == 1 ? "1er" : rank + "e";
    }

    /** « 1 234,5 USD » ; la devise est toujours écrite quand elle est connue. */
    static String amount(BigDecimal value, String currency) {
        String number = french(value, MAX_PRICE_DECIMALS, 2);
        return currency == null || currency.isBlank() ? number : number + " " + currency;
    }

    private static String quantityOf(BigDecimal quantity, String symbol) {
        return french(quantity, MAX_QUANTITY_DECIMALS, 0) + " " + symbol;
    }

    private static String side(boolean isBuy) {
        return isBuy ? "achat" : "vente";
    }

    private static String portfolioLink(UUID portfolioId) {
        return portfolioId == null ? "/portfolios" : "/portfolios/" + portfolioId;
    }

    private static String french(BigDecimal value, int maxDecimals, int minDecimals) {
        NumberFormat format = NumberFormat.getNumberInstance(Locale.FRANCE);
        format.setMaximumFractionDigits(maxDecimals);
        format.setMinimumFractionDigits(minDecimals);
        return format.format(value);
    }
}

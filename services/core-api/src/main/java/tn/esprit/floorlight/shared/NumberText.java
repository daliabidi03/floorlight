package tn.esprit.floorlight.shared;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.Locale;

/**
 * Un prix ou une quantité écrit à la française dans les messages : « 1 092,10 », « 0,01 », « 5 »
 * (CLAUDE.md §3). Les chiffres donnés sont gardés tels quels : ni arrondi, ni décimale ajoutée.
 * Un pourcentage s'écrit « 32,5 % » (espace fine insécable avant le signe, comme l'interface).
 */
public final class NumberText {

    private NumberText() {}

    public static String of(BigDecimal value) {
        DecimalFormat format = new DecimalFormat("#,##0", DecimalFormatSymbols.getInstance(Locale.FRANCE));
        int decimals = Math.max(value.scale(), 0);
        format.setMinimumFractionDigits(decimals);
        format.setMaximumFractionDigits(decimals);
        return format.format(value);
    }

    /** Sans les zéros inutiles : une quantité « 5.00000000 » s'écrit « 5 ». */
    public static String compact(BigDecimal value) {
        return of(value.stripTrailingZeros());
    }

    /** Un seuil en pourcentage, avec ses seules décimales utiles : 0,40 → « 40 % », 0,0250 → « 2,5 % ». */
    public static String compactPercent(BigDecimal ratio) {
        return compact(ratio.movePointRight(2)) + "\u202f%";
    }

    /** Une part en pourcentage, arrondie au plus proche pair : 0,3249 → « 32,5 % » (1 décimale). */
    public static String percent(BigDecimal ratio, int decimals) {
        return of(ratio.movePointRight(2).setScale(decimals, RoundingMode.HALF_EVEN)) + "\u202f%";
    }
}

package tn.esprit.floorlight.shared;

import java.math.BigDecimal;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.Locale;

/**
 * Un prix ou une quantité écrit à la française dans les messages : « 1 092,10 », « 0,01 », « 5 »
 * (CLAUDE.md §3). Les chiffres donnés sont gardés tels quels : ni arrondi, ni décimale ajoutée.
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
}

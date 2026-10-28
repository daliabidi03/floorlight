package tn.esprit.floorlight.portfolio.domain;

import java.math.BigDecimal;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.Locale;

/** Un montant écrit à la française dans les messages : « 100 128,03 USD » (CLAUDE.md §3). */
public final class MoneyText {

    private MoneyText() {}

    public static String of(BigDecimal amount, ReferenceCurrency currency) {
        DecimalFormat format = new DecimalFormat("#,##0", DecimalFormatSymbols.getInstance(Locale.FRANCE));
        format.setMinimumFractionDigits(currency.minorUnits());
        format.setMaximumFractionDigits(currency.minorUnits());
        return format.format(currency.round(amount)) + " " + currency.name();
    }
}

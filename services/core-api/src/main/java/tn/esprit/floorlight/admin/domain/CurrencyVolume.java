package tn.esprit.floorlight.admin.domain;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/** Exécutions et montant échangé sur la période dans une devise de cotation (ADM-11). */
public record CurrencyVolume(String currency, long executions, BigDecimal notional) {

    /** Les journées additionnées devise par devise : des devises différentes ne s'additionnent pas. */
    public static List<CurrencyVolume> totalsOf(List<DayVolume> days) {
        Map<String, CurrencyVolume> totals = new TreeMap<>();
        for (DayVolume day : days) {
            totals.merge(
                    day.currency(),
                    new CurrencyVolume(day.currency(), day.executions(), day.notional()),
                    (sum, more) -> new CurrencyVolume(
                            sum.currency(),
                            sum.executions() + more.executions(),
                            sum.notional().add(more.notional())));
        }
        return List.copyOf(totals.values());
    }
}

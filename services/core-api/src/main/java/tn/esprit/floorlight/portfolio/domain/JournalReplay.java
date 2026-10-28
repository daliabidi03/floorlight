package tn.esprit.floorlight.portfolio.domain;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * Le journal d'un portefeuille rejoué en états de fin de journée (UI-05, ADR-012 D19) : depuis la
 * dernière réinitialisation (ou l'ouverture), les liquidités après chaque mouvement et les
 * quantités ajoutées par les achats, retirées par les ventes. Une journée sans mouvement n'a pas
 * d'état : elle garde celui de la veille.
 */
public final class JournalReplay {

    private JournalReplay() {}

    /** Le journal, dans l'ordre de son écriture. */
    public static List<DayState> dayStates(List<PortfolioTransaction> journal) {
        int start = 0;
        for (int index = 0; index < journal.size(); index++) {
            TransactionKind kind = journal.get(index).kind();
            if (kind == TransactionKind.RESET || kind == TransactionKind.INITIAL_CAPITAL) {
                start = index;
            }
        }
        Map<LocalDate, DayState> endOfDay = new TreeMap<>();
        Map<String, BigDecimal> held = new LinkedHashMap<>();
        for (PortfolioTransaction line : journal.subList(start, journal.size())) {
            BigDecimal quantity = line.quantity() == null ? BigDecimal.ZERO : line.quantity();
            // Les frais ne changent que les liquidités
            if (line.kind() == TransactionKind.BUY) {
                held.merge(line.symbol(), quantity, BigDecimal::add);
            } else if (line.kind() == TransactionKind.SELL) {
                held.merge(line.symbol(), quantity.negate(), BigDecimal::add);
            } else if (line.kind() == TransactionKind.RESET || line.kind() == TransactionKind.INITIAL_CAPITAL) {
                held.clear();
            }
            held.values().removeIf(remaining -> remaining.signum() == 0);
            LocalDate day = line.occurredAt().atOffset(ZoneOffset.UTC).toLocalDate();
            endOfDay.put(day, new DayState(day, line.cashAfter(), held));
        }
        return new ArrayList<>(endOfDay.values());
    }
}

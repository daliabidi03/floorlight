package tn.esprit.floorlight.risk.domain;

import java.util.ArrayList;
import java.util.List;

/**
 * Veille du marché tournante et bornée (ADR-012 D17) : à chaque passage, au plus {@code budget}
 * portefeuilles, en reprenant là où le passage précédent s'est arrêté. Sous le budget, tous les
 * portefeuilles à chaque passage, comme avant ; au-delà, chacun est revu tous les quelques passages,
 * et le calcul demandé à market-engine reste le même quel que soit le nombre de portefeuilles.
 */
public final class SweepRotation {

    private SweepRotation() {}

    /** Les cibles d'un passage, dans l'ordre, et la position où commencera le suivant. */
    public record Window<T>(List<T> targets, int nextStart) {}

    public static <T> Window<T> next(List<T> targets, int start, int budget) {
        if (budget <= 0) {
            throw new IllegalArgumentException("le budget de la veille est positif");
        }
        int size = targets.size();
        if (size <= budget) {
            return new Window<>(List.copyOf(targets), 0);
        }
        int from = Math.floorMod(start, size);
        List<T> chosen = new ArrayList<>(budget);
        for (int offset = 0; offset < budget; offset++) {
            chosen.add(targets.get((from + offset) % size));
        }
        return new Window<>(List.copyOf(chosen), (from + budget) % size);
    }
}

package tn.esprit.floorlight.demo.domain;

import java.math.BigDecimal;
import java.util.Objects;

/**
 * Un ordre qu'un client de démonstration envoie à la plateforme, comme depuis l'écran Trader :
 * sens, type, quantité, prix limite ou seuil, validité, protection éventuelle d'un achat.
 */
public record DemoOrder(
        String symbol,
        Side side,
        Type type,
        BigDecimal quantity,
        BigDecimal limitPrice,
        BigDecimal stopPrice,
        Validity validity,
        BigDecimal stopLossPrice,
        BigDecimal takeProfitPrice,
        BigDecimal trailingShare) {

    public enum Side {
        BUY,
        SELL
    }

    public enum Type {
        MARKET,
        LIMIT,
        STOP,
        STOP_LIMIT
    }

    public enum Validity {
        DAY,
        GTC
    }

    public DemoOrder {
        Objects.requireNonNull(symbol, "symbol");
        if (quantity.signum() <= 0) {
            throw new IllegalArgumentException("Une quantité positive : " + symbol);
        }
    }

    public boolean hasProtection() {
        return stopLossPrice != null || takeProfitPrice != null || trailingShare != null;
    }
}

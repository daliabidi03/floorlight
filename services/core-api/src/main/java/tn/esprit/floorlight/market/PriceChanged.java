package tn.esprit.floorlight.market;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Un nouveau prix vient d'être reçu de market-engine et mis en cache. Les ordres en attente sur cet
 * instrument sont alors évalués (TRD-03). Publié à chaque cotation, sur le fil de réception : un
 * écouteur ne doit jamais y faire de travail long.
 */
public record PriceChanged(String symbol, BigDecimal price, Instant quotedAt) {}

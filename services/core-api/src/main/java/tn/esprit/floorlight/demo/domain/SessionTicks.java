package tn.esprit.floorlight.demo.domain;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;

/**
 * Les quatre cotations rejouées d'une séance (ADR-017) : l'ouverture, les deux extrêmes de la
 * journée, la clôture. La bougie journalière ne dit pas dans quel ordre le plus haut et le plus
 * bas ont été atteints : une journée de hausse (clôture au-dessus de l'ouverture) passe d'abord
 * par son plus bas, une journée de baisse d'abord par son plus haut. C'est la règle usuelle des
 * backtests sur bougies journalières ; elle est écrite dans l'ADR.
 */
public final class SessionTicks {

    /** L'ouverture une minute après le début, la clôture une minute avant la fin. */
    static final Duration EDGE = Duration.ofMinutes(1);
    /** Les deux extrêmes au tiers et aux deux tiers de la séance. */
    static final double FIRST_EXTREME = 1.0 / 3;

    static final double SECOND_EXTREME = 2.0 / 3;

    private SessionTicks() {}

    public static List<SessionTick> of(ReplayedSession session) {
        boolean isUpDay = session.close().compareTo(session.open()) >= 0;
        BigDecimal firstExtreme = isUpDay ? session.low() : session.high();
        BigDecimal secondExtreme = isUpDay ? session.high() : session.low();
        Duration length = Duration.between(session.opensAt(), session.closesAt());
        Instant opening = session.opensAt().plus(EDGE);
        Instant first = session.opensAt().plus(fraction(length, FIRST_EXTREME));
        Instant second = session.opensAt().plus(fraction(length, SECOND_EXTREME));
        Instant closing = session.closesAt().minus(EDGE);
        BigDecimal open = session.open();
        return List.of(
                tick(session, opening, open, open, open, 0),
                tick(
                        session,
                        first,
                        firstExtreme,
                        open.max(firstExtreme),
                        open.min(firstExtreme),
                        volumeShare(session, FIRST_EXTREME)),
                tick(
                        session,
                        second,
                        secondExtreme,
                        session.high(),
                        session.low(),
                        volumeShare(session, SECOND_EXTREME)),
                tick(session, closing, session.close(), session.high(), session.low(), session.volume()));
    }

    private static Duration fraction(Duration length, double share) {
        return Duration.ofSeconds(Math.round(length.toSeconds() * share));
    }

    private static long volumeShare(ReplayedSession session, double share) {
        return Math.round(session.volume() * share);
    }

    private static SessionTick tick(
            ReplayedSession session, Instant at, BigDecimal price, BigDecimal high, BigDecimal low, long volume) {
        return new SessionTick(session.symbol(), at, price, session.previousClose(), session.open(), high, low, volume);
    }
}

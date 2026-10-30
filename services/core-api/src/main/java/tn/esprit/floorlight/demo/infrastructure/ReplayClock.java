package tn.esprit.floorlight.demo.infrastructure;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import tn.esprit.floorlight.demo.domain.ReplayTime;

/**
 * L'horloge du processus de rejeu (ADR-017) : toute la plateforme y lit l'heure rejouée (ordres,
 * jetons, audit, expirations). Elle ne bouge que quand le rejeu la déplace.
 */
final class ReplayClock extends Clock implements ReplayTime {

    private volatile Instant now;

    ReplayClock(Instant start) {
        this.now = start;
    }

    @Override
    public void moveTo(Instant instant) {
        this.now = instant;
    }

    @Override
    public Instant instant() {
        return now;
    }

    @Override
    public ZoneId getZone() {
        return ZoneOffset.UTC;
    }

    @Override
    public Clock withZone(ZoneId zone) {
        if (!ZoneOffset.UTC.equals(zone)) {
            throw new UnsupportedOperationException("L'horloge du rejeu est en UTC (CLAUDE.md §3)");
        }
        return this;
    }
}

package tn.esprit.floorlight.admin.domain;

import java.time.Instant;

/**
 * État d'un concours dans les statistiques de l'Arène (ADM-11, ADR-026 D8) : celui que voient les
 * élèves (même règle que {@code Competition.statusAt} : le début compris, la fin exclue), ou
 * « archivé » quand le formateur l'a retiré de leur liste. L'ordre est celui de l'affichage, comme
 * dans l'Arène : ceux qui se jouent, ceux qui arrivent, les terminés, puis les archivés.
 */
public enum ArenaCompetitionStatus {
    RUNNING,
    UPCOMING,
    FINISHED,
    ARCHIVED;

    public static ArenaCompetitionStatus of(Instant startsAt, Instant endsAt, Instant archivedAt, Instant now) {
        if (archivedAt != null) {
            return ARCHIVED;
        }
        if (now.isBefore(startsAt)) {
            return UPCOMING;
        }
        return now.isBefore(endsAt) ? RUNNING : FINISHED;
    }
}

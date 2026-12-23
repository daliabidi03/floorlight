package tn.esprit.floorlight.commandcenter.domain;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * L'importance d'un événement du Radar et le choix des cinq montrés (F-DSH-01, EXT-243, B.4). Une
 * mesure, jamais une recommandation : un risque sur le portefeuille passe avant une séance
 * inhabituelle, puis une forte variation, une actualité, l'agenda.
 */
public final class RadarRanking {

    /** Cinq événements au plus. */
    public static final int SHOWN_EVENTS = 5;
    /** Deux d'un même type au plus, tant que d'autres types attendent : le Radar reste varié. */
    public static final int MAX_PER_KIND = 2;

    /** Un seuil touché (écart 0) vaut 100 ; chaque point de pourcentage d'écart retire 10. */
    static final int RISK_AT_TRIGGER = 100;

    static final int RISK_POINTS_PER_PERCENT = 10;
    static final int RISK_ALERTS_IMPORTANCE = 85;
    static final int HELD_ANOMALY = 80;
    static final int OTHER_ANOMALY = 60;
    /** Une variation : 40, plus 2 par point de pourcentage (30 au plus), plus les bonus. */
    static final int MOVE_BASE = 40;

    static final int MOVE_POINTS_PER_PERCENT = 2;
    static final int MOVE_MAX_CHANGE_POINTS = 30;
    static final double HEAVY_VOLUME = 2.0;
    static final int HEAVY_VOLUME_BONUS = 10;
    static final int HELD_BONUS = 10;
    static final int NEWS_BASE = 35;
    static final int TONED_NEWS_BONUS = 10;
    static final int AGENDA_BASE = 30;
    static final int AGENDA_SOON_DAYS = 1;
    static final int AGENDA_SOON_BONUS = 10;
    static final int AGENDA_WEEK_DAYS = 7;
    static final int AGENDA_WEEK_BONUS = 5;
    private static final double PERCENT = 100.0;
    private static final Comparator<RadarEvent> ORDER = Comparator.comparingInt(RadarEvent::importance)
            .reversed()
            .thenComparing(RadarEvent::kind)
            .thenComparing(RadarEvent::subject);

    private RadarRanking() {}

    static int riskImportance(double distanceRatio) {
        return RISK_AT_TRIGGER - (int) Math.round(distanceRatio * PERCENT * RISK_POINTS_PER_PERCENT);
    }

    static int anomalyImportance(boolean isHeld) {
        return isHeld ? HELD_ANOMALY : OTHER_ANOMALY;
    }

    static int moveImportance(double changeRatio, Optional<Double> relativeVolume, boolean isHeld) {
        int changePoints = (int)
                Math.min(Math.round(Math.abs(changeRatio) * PERCENT * MOVE_POINTS_PER_PERCENT), MOVE_MAX_CHANGE_POINTS);
        int volumeBonus =
                relativeVolume.filter(volume -> volume >= HEAVY_VOLUME).isPresent() ? HEAVY_VOLUME_BONUS : 0;
        return MOVE_BASE + changePoints + volumeBonus + (isHeld ? HELD_BONUS : 0);
    }

    static int newsImportance(String tone, boolean isHeld) {
        return NEWS_BASE + ("neutral".equals(tone) ? 0 : TONED_NEWS_BONUS) + (isHeld ? HELD_BONUS : 0);
    }

    static int agendaImportance(LocalDate day, LocalDate today) {
        long days = ChronoUnit.DAYS.between(today, day);
        int bonus = days <= AGENDA_SOON_DAYS ? AGENDA_SOON_BONUS : days <= AGENDA_WEEK_DAYS ? AGENDA_WEEK_BONUS : 0;
        return AGENDA_BASE + bonus;
    }

    /**
     * Les cinq plus importants, du plus au moins important ; à importance égale, l'ordre des types
     * ({@link RadarKind}), puis le sujet. Deux d'un même type au plus, sauf s'il ne reste qu'eux.
     */
    public static List<RadarEvent> chosen(List<RadarEvent> candidates) {
        List<RadarEvent> sorted = candidates.stream().sorted(ORDER).toList();
        List<RadarEvent> selection = new ArrayList<>();
        List<RadarEvent> setAside = new ArrayList<>();
        Map<RadarKind, Integer> perKind = new EnumMap<>(RadarKind.class);
        for (RadarEvent event : sorted) {
            int count = perKind.getOrDefault(event.kind(), 0);
            if (count >= MAX_PER_KIND) {
                setAside.add(event);
            } else if (selection.size() < SHOWN_EVENTS) {
                perKind.put(event.kind(), count + 1);
                selection.add(event);
            }
        }
        // Pas assez de types différents : les mis de côté complètent, dans leur ordre
        for (RadarEvent event : setAside) {
            if (selection.size() >= SHOWN_EVENTS) {
                break;
            }
            selection.add(event);
        }
        return selection.stream().sorted(ORDER).toList();
    }
}

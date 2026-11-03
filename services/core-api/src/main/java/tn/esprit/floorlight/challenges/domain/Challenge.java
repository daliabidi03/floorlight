package tn.esprit.floorlight.challenges.domain;

/**
 * Les défis individuels de l'Arène (FOR-06, ADR-026 D5-D6) : chacun compte une mesure de
 * l'historique du compte jusqu'à sa cible, et donne son badge une fois réussi. L'icône du badge
 * est un code que l'interface dessine.
 */
public enum Challenge {
    FIRST_TRADE(
            Measure.EXECUTED_ORDERS,
            1,
            "Premier ordre",
            "Faire exécuter un premier ordre, dans n'importe quel portefeuille.",
            "Premier pas",
            "footprints"),
    FOUR_MARKETS(
            Measure.ASSET_CLASSES_BOUGHT,
            4,
            "Les quatre marchés",
            "Acheter au moins une fois une action, une obligation, une matière première et une devise.",
            "Globe-trotter",
            "globe"),
    SAFETY_NET(
            Measure.STOPS_SET,
            1,
            "Filet de sécurité",
            "Protéger une position par un stop-loss ou un stop suiveur.",
            "Prudent",
            "shield"),
    TEN_TRADES(
            Measure.EXECUTED_ORDERS,
            10,
            "Dix ordres exécutés",
            "Faire exécuter dix ordres, achats et ventes confondus.",
            "Habitué de la salle",
            "repeat"),
    FIVE_LESSONS(
            Measure.LESSONS_READ, 5, "Cinq leçons lues", "Lire cinq leçons de l'Académie.", "Curieux", "book-open"),
    THREE_QUIZZES(
            Measure.LESSON_QUIZZES_PASSED,
            3,
            "Trois quiz réussis",
            "Réussir le quiz de trois leçons différentes.",
            "Bon élève",
            "circle-check"),
    FINAL_EXAM(
            Measure.EVALUATIONS_PASSED,
            1,
            "Évaluation finale",
            "Réussir l'évaluation finale d'un parcours de l'Académie.",
            "Diplômé",
            "graduation-cap"),
    COMPETITOR(Measure.COMPETITIONS_JOINED, 1, "Dans l'arène", "S'inscrire à un concours.", "Compétiteur", "swords"),
    PODIUM(
            Measure.PODIUMS,
            1,
            "Sur le podium",
            "Finir dans les trois premiers d'un concours d'au moins cinq participants.",
            "Médaillé",
            "medal");

    /** Un podium à trois ou quatre inscrits ne dirait rien : il en faut au moins cinq. */
    public static final int PODIUM_MIN_PARTICIPANTS = 5;

    public static final int PODIUM_LAST_RANK = 3;

    private final Measure measure;
    private final int target;
    private final String title;
    private final String description;
    private final String badgeName;
    private final String badgeIcon;

    Challenge(Measure measure, int target, String title, String description, String badgeName, String badgeIcon) {
        this.measure = measure;
        this.target = target;
        this.title = title;
        this.description = description;
        this.badgeName = badgeName;
        this.badgeIcon = badgeIcon;
    }

    public Measure measure() {
        return measure;
    }

    public int target() {
        return target;
    }

    public String title() {
        return title;
    }

    public String description() {
        return description;
    }

    public String badgeName() {
        return badgeName;
    }

    public String badgeIcon() {
        return badgeIcon;
    }
}

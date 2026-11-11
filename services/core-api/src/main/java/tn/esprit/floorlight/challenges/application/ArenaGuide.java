package tn.esprit.floorlight.challenges.application;

import java.util.List;
import tn.esprit.floorlight.challenges.domain.Challenge;
import tn.esprit.floorlight.challenges.domain.CompetitionRules;

/**
 * Le guide de l'Arène (EXT-83) : ce que c'est, comment ça marche, ce qu'on y trouve, pourquoi
 * chaque choix ; et, pour chaque onglet, où l'on est et ce qu'on va y faire. Écrit une fois, ici ;
 * les réglages cités sont lus dans les règles qui les appliquent.
 */
public final class ArenaGuide {

    private static final long SNAPSHOT_MINUTES = CompetitionRules.SNAPSHOT_INTERVAL.toMinutes();
    private static final int PERCENT = 100;

    /** Une question et sa réponse courte. */
    public record Answer(String question, String answer) {}

    /** Une étape de ce qu'on fait dans un onglet. */
    public record Step(String title, String text) {}

    /** Un onglet de l'Arène : où l'on est, et ce qu'on y fait, dans l'ordre. */
    public record Tab(String code, String title, String purpose, List<Step> steps) {}

    /** Un choix de conception, et sa raison. */
    public record Choice(String choice, String why) {}

    public record Content(List<Answer> answers, List<Tab> tabs, List<Choice> choices) {}

    private ArenaGuide() {}

    public static Content content() {
        return new Content(answers(), tabs(), choices());
    }

    private static List<Answer> answers() {
        return List.of(
                new Answer(
                        "Qu'est-ce que l'Arène ?",
                        "L'endroit où l'on se mesure aux autres et à soi-même : des concours entre élèves, "
                                + "des défis personnels qui donnent des badges, et le classement de la Salle des "
                                + "jeux. Tout s'y joue en argent virtuel."),
                new Answer(
                        "Comment ça marche ?",
                        "Un concours donne à chaque inscrit le même capital, sur les mêmes dates, dans un "
                                + "portefeuille à part. Sa valeur est relevée toutes les "
                                + SNAPSHOT_MINUTES
                                + " minutes ; le classement suit un score qui retire au rendement la moitié de la "
                                + "plus forte baisse subie."),
                new Answer(
                        "Qu'y trouve-t-on ?",
                        "Trois onglets : les concours (ouverts, en cours, terminés, avec leur classement), "
                                + Challenge.values().length
                                + " défis et leurs badges, et le classement de la Salle des jeux."),
                new Answer(
                        "Pourquoi un classement ajusté au risque ?",
                        "Pour ne pas récompenser le hasard : sans lui, tout miser sur un seul titre "
                                + "gagnerait souvent. Un gain obtenu sans grosse chute passe devant le même "
                                + "gain obtenu en frôlant la ruine."));
    }

    private static List<Tab> tabs() {
        return List.of(
                new Tab(
                        "concours",
                        "Concours",
                        "Vous êtes dans les concours : on s'y mesure aux autres élèves.",
                        List.of(
                                new Step("Choisir", "Un concours ouvert : ses dates, son capital, ses règles."),
                                new Step("S'inscrire", "Un portefeuille du concours est créé avec le capital."),
                                new Step("Trader", "Passer ses ordres dans ce portefeuille, dans le Trader."),
                                new Step("Suivre", "Son rang, son score, son rendement et sa plus forte baisse."),
                                new Step("Finir", "Le classement final est figé à la fin du concours."))),
                new Tab(
                        "defis",
                        "Défis et badges",
                        "Vous êtes dans les défis : on s'y mesure à soi-même.",
                        List.of(
                                new Step("Lire le défi", "Ce qu'il demande et où vous en êtes."),
                                new Step("Le relever", "En tradant, en lisant, en réussissant un quiz."),
                                new Step("Gagner le badge", "Il s'affiche dès que la cible est atteinte."))),
                new Tab(
                        "salle-des-jeux",
                        "Salle des jeux",
                        "Vous êtes dans le classement de la Salle des jeux.",
                        List.of(
                                new Step("Jouer", "Un niveau de la Salle des jeux, une crise à traverser."),
                                new Step("Marquer", "Chaque niveau réussi ajoute son meilleur score."),
                                new Step("Se comparer", "Le classement : score cumulé, puis niveaux réussis."))));
    }

    private static List<Choice> choices() {
        return List.of(
                new Choice(
                        "Même capital et mêmes dates pour tous",
                        "Seules les décisions départagent les élèves, pas la taille du portefeuille."),
                new Choice(
                        "Score = rendement − "
                                + Math.round(CompetitionRules.DRAWDOWN_WEIGHT * PERCENT)
                                + " % de la plus forte baisse",
                        "Il existe toujours, même pour un portefeuille resté en liquidités, et une "
                                + "grosse chute coûte des places (F-ARN-01)."),
                new Choice(
                        "Un relevé toutes les " + SNAPSHOT_MINUTES + " minutes",
                        "Assez fin pour voir les chutes, sans relire chaque cotation."),
                new Choice(
                        "Un portefeuille à part pour chaque concours",
                        "Vos autres portefeuilles ne comptent pas : chacun part du même point."),
                new Choice(
                        "Un podium à partir de " + Challenge.PODIUM_MIN_PARTICIPANTS + " inscrits",
                        "Finir premier sur deux ne dirait rien."),
                new Choice(
                        "Des défis à badges",
                        "Ils guident les débutants vers chaque geste important : premier ordre, "
                                + "stop-loss, quatre marchés, leçons et quiz."));
    }
}

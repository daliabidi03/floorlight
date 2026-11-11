package tn.esprit.floorlight.challenges.api;

import java.util.List;

/** Contrats du guide de l'Arène (EXT-83). */
final class ArenaGuideContracts {

    private ArenaGuideContracts() {}

    /** Une question et sa réponse courte. */
    record AnswerResponse(String question, String answer) {}

    record StepResponse(String title, String text) {}

    /** Un onglet : où l'on est, et ce qu'on y fait, dans l'ordre. */
    record TabResponse(String code, String title, String purpose, List<StepResponse> steps) {}

    record ChoiceResponse(String choice, String why) {}

    record ArenaGuideResponse(List<AnswerResponse> answers, List<TabResponse> tabs, List<ChoiceResponse> choices) {}
}

package tn.esprit.floorlight.learning.domain;

import java.util.List;
import java.util.Optional;

/**
 * Les vecteurs de sens des textes de Dali (ADR-078 D2), calculés par ai-service. Absent, lent ou en
 * panne : rien, et Dali cherche par les mots seuls.
 */
public interface DaliEmbedder {

    /** Un vecteur de longueur 1 par passage, dans l'ordre ; rien si ai-service ne répond pas. */
    Optional<List<float[]>> passages(List<String> texts);

    /** Le vecteur d'une question ; rien si ai-service ne répond pas à temps. */
    Optional<float[]> query(String text);
}

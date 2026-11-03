package tn.esprit.floorlight.learning.domain;

import java.util.function.Supplier;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Un contenu écrit par un formateur passe par les mêmes records que le contenu livré (ADR-027 D1) :
 * leur refus devient un refus expliqué de l'API (400), avec la même phrase.
 */
public final class ContentCheck {

    private ContentCheck() {}

    public static <T> T accepted(String code, Supplier<T> build) {
        try {
            return build.get();
        } catch (IllegalArgumentException rejected) {
            throw new BusinessException(Kind.INVALID_REQUEST, code, rejected.getMessage());
        }
    }
}

package tn.esprit.floorlight.identity.domain;

import java.time.Instant;
import java.util.UUID;

/**
 * La photo de profil d'un compte (EXT-102) : une image téléversée, déjà recadrée, réduite et
 * ré-encodée, ou un avatar de la galerie.
 *
 * @param galleryKey l'avatar choisi ; nul pour une image téléversée
 * @param image le PNG de 256 px ; nul pour un avatar de la galerie
 */
public record Avatar(UUID userId, Kind kind, String galleryKey, byte[] image, Instant updatedAt) {

    public enum Kind {
        UPLOAD,
        GALLERY
    }

    public static final String CONTENT_TYPE = "image/png";

    @Override
    public String toString() {
        return "Avatar[" + kind + ", " + galleryKey + "]";
    }
}

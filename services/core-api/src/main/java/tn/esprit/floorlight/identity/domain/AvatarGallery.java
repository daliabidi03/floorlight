package tn.esprit.floorlight.identity.domain;

import java.util.List;

/**
 * La galerie d'avatars (EXT-102) : des illustrations Fluent Emoji 3D de Microsoft (licence MIT), le
 * même jeu que les images de la barre latérale. Le fichier de chaque clé est
 * {@code /media/avatars/<clé>.webp}, servi par l'interface.
 */
public final class AvatarGallery {

    /** Les clés acceptées, dans l'ordre de la galerie. */
    public static final List<String> KEYS = List.of(
            "fox",
            "owl",
            "lion",
            "panda",
            "turtle",
            "eagle",
            "bear",
            "rabbit",
            "rocket",
            "globe",
            "compass",
            "crystal-ball");

    private AvatarGallery() {}

    public static boolean contains(String key) {
        return key != null && KEYS.contains(key);
    }
}

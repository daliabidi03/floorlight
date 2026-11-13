package tn.esprit.floorlight.identity.application;

import java.time.Clock;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.domain.Avatar;
import tn.esprit.floorlight.identity.domain.AvatarGallery;
import tn.esprit.floorlight.identity.domain.Avatars;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * La photo de profil (EXT-102) : une image téléversée, traitée avant d'être gardée
 * ({@link AvatarImages}), ou un avatar de la galerie ; ou rien, et l'écran montre les initiales.
 * Chacun ne lit et ne change que la sienne.
 */
@Service
public class AvatarService {

    private final Avatars avatars;
    private final Clock clock;

    AvatarService(Avatars avatars, Clock clock) {
        this.avatars = avatars;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Optional<Avatar> of(UUID userId) {
        return avatars.findOf(userId);
    }

    @Transactional
    public Avatar upload(UUID userId, byte[] image) {
        Avatar avatar = new Avatar(userId, Avatar.Kind.UPLOAD, null, AvatarImages.squarePng(image), clock.instant());
        avatars.save(avatar);
        return avatar;
    }

    @Transactional
    public Avatar choose(UUID userId, String galleryKey) {
        if (!AvatarGallery.contains(galleryKey)) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST, "AVATAR_UNKNOWN", "Cet avatar n'est pas dans la galerie.");
        }
        Avatar avatar = new Avatar(userId, Avatar.Kind.GALLERY, galleryKey, null, clock.instant());
        avatars.save(avatar);
        return avatar;
    }

    @Transactional
    public void remove(UUID userId) {
        avatars.deleteOf(userId);
    }
}

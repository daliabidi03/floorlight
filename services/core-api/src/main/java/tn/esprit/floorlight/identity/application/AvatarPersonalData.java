package tn.esprit.floorlight.identity.application;

import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.domain.Avatars;
import tn.esprit.floorlight.shared.PersonalDataSection;

/** La photo de profil dans l'export des données (SEC-05, EXT-102) : l'image elle-même, en base64. */
@Component
class AvatarPersonalData implements PersonalDataSection {

    private final Avatars avatars;

    AvatarPersonalData(Avatars avatars) {
        this.avatars = avatars;
    }

    @Override
    public String name() {
        return "photoDeProfil";
    }

    @Override
    @Transactional(readOnly = true)
    public Object exportFor(UUID userId) {
        return avatars.findOf(userId)
                .map(avatar -> {
                    Map<String, Object> exported = new LinkedHashMap<>();
                    exported.put("kind", avatar.kind().name());
                    exported.put("galleryKey", avatar.galleryKey());
                    exported.put(
                            "pngBase64",
                            avatar.image() == null ? null : Base64.getEncoder().encodeToString(avatar.image()));
                    exported.put("updatedAt", avatar.updatedAt().toString());
                    return exported;
                })
                .orElse(Map.of());
    }
}

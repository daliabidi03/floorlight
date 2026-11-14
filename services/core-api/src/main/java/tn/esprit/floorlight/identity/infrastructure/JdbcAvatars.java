package tn.esprit.floorlight.identity.infrastructure;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.identity.domain.Avatar;
import tn.esprit.floorlight.identity.domain.Avatars;

/** Les photos de profil en SQL (JDBC) : une ligne par compte, remplacée à chaque changement. */
@Repository
class JdbcAvatars implements Avatars {

    private final JdbcClient jdbc;

    JdbcAvatars(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public Optional<Avatar> findOf(UUID userId) {
        return jdbc.sql("SELECT user_id, kind, gallery_key, image, updated_at FROM core.user_avatars"
                        + " WHERE user_id = :userId")
                .param("userId", userId)
                .query((row, rowNumber) -> new Avatar(
                        row.getObject("user_id", UUID.class),
                        Avatar.Kind.valueOf(row.getString("kind")),
                        row.getString("gallery_key"),
                        row.getBytes("image"),
                        row.getObject("updated_at", OffsetDateTime.class).toInstant()))
                .optional();
    }

    @Override
    public void save(Avatar avatar) {
        jdbc.sql("INSERT INTO core.user_avatars (user_id, kind, gallery_key, image, content_type, updated_at)"
                        + " VALUES (:userId, :kind, :galleryKey, :image, :contentType, :updatedAt)"
                        + " ON CONFLICT (user_id) DO UPDATE SET kind = EXCLUDED.kind,"
                        + " gallery_key = EXCLUDED.gallery_key, image = EXCLUDED.image,"
                        + " content_type = EXCLUDED.content_type, updated_at = EXCLUDED.updated_at")
                .param("userId", avatar.userId())
                .param("kind", avatar.kind().name())
                .param("galleryKey", avatar.galleryKey())
                .param("image", avatar.image())
                .param("contentType", avatar.image() == null ? null : Avatar.CONTENT_TYPE)
                .param("updatedAt", OffsetDateTime.ofInstant(avatar.updatedAt(), ZoneOffset.UTC))
                .update();
    }

    @Override
    public void deleteOf(UUID userId) {
        jdbc.sql("DELETE FROM core.user_avatars WHERE user_id = :userId")
                .param("userId", userId)
                .update();
    }
}

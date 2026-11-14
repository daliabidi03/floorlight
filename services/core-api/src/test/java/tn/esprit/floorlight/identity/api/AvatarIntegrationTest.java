package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Map;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.json.JsonMapper;

/**
 * Ma photo de profil (EXT-102) : une image téléversée, recadrée et ré-encodée, lue par son titulaire
 * seul ; un avatar de la galerie ; le retrait ; l'export des données la contient.
 */
@IntegrationTest
class AvatarIntegrationTest {

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    private ApiClient api;

    @BeforeEach
    void openClient() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
    }

    private static byte[] jpeg(int width, int height) throws IOException {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB), "jpg", output);
        return output.toByteArray();
    }

    private MvcTestResult upload(String token, byte[] bytes) {
        return mockMvc.put()
                .uri("/api/v1/me/avatar")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .multipart()
                .file(new MockMultipartFile("image", "photo.jpg", "image/jpeg", bytes))
                .exchange();
    }

    @Test
    void anUploadedPhotoIsKeptSquareAndReadOnlyByItsHolder() throws IOException {
        String email = api.registerVerifiedClient("avatar", "Avec photo");
        String token = api.login(email, ApiClient.STRONG_PASSWORD).accessToken();
        assertThat(api.get("/api/v1/me/avatar", token)).hasStatus(204);

        MvcTestResult uploaded = upload(token, jpeg(800, 600));

        assertThat(uploaded).hasStatusOk();
        assertThat(api.body(uploaded).get("kind").asString()).isEqualTo("UPLOAD");
        MvcTestResult image = api.get("/api/v1/me/avatar/image", token);
        assertThat(image).hasStatusOk().hasContentType("image/png");
        BufferedImage kept = ImageIO.read(
                new java.io.ByteArrayInputStream(image.getResponse().getContentAsByteArray()));
        assertThat(kept.getWidth()).isEqualTo(256);
        assertThat(kept.getHeight()).isEqualTo(256);
        // Sans jeton, rien
        assertThat(mockMvc.get().uri("/api/v1/me/avatar/image").exchange()).hasStatus(401);
        // L'export des données contient la photo
        assertThat(api.body(api.get("/api/v1/me/export", token)).toString()).contains("photoDeProfil", "pngBase64");
    }

    @Test
    void aWrongFileIsRefusedWithItsReason() throws IOException {
        String email = api.registerVerifiedClient("avatar-refus", "Photo refusée");
        String token = api.login(email, ApiClient.STRONG_PASSWORD).accessToken();

        MvcTestResult gif = upload(token, "GIF89a....".getBytes(java.nio.charset.StandardCharsets.ISO_8859_1));
        assertThat(gif).hasStatus(400);
        assertThat(api.body(gif).get("code").asString()).isEqualTo("IMAGE_FORMAT");
        MvcTestResult huge = upload(token, jpeg(5000, 10));
        assertThat(huge).hasStatus(400);
        assertThat(api.body(huge).get("code").asString()).isEqualTo("IMAGE_TOO_BIG");
    }

    @Test
    void anAvatarComesFromTheGalleryOnlyAndCanBeRemoved() {
        String email = api.registerVerifiedClient("avatar-galerie", "Avec avatar");
        String token = api.login(email, ApiClient.STRONG_PASSWORD).accessToken();

        assertThat(api.body(api.get("/api/v1/me/avatar/gallery", token))
                        .get("keys")
                        .toString())
                .contains("fox");
        assertThat(api.put("/api/v1/me/avatar/gallery", Map.of("key", "dragon"), token))
                .hasStatus(400);
        MvcTestResult chosen = api.put("/api/v1/me/avatar/gallery", Map.of("key", "fox"), token);
        assertThat(chosen).hasStatusOk();
        assertThat(api.body(chosen).get("galleryKey").asString()).isEqualTo("fox");
        assertThat(api.get("/api/v1/me/avatar/image", token)).hasStatus(404);

        assertThat(api.delete("/api/v1/me/avatar", token)).hasStatus(204);
        assertThat(api.get("/api/v1/me/avatar", token)).hasStatus(204);
    }
}

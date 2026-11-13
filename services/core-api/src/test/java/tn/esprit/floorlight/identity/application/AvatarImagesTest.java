package tn.esprit.floorlight.identity.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.shared.BusinessException;

/** La photo téléversée, traitée avant d'être gardée (EXT-102) : exemples construits à la main. */
class AvatarImagesTest {

    private static byte[] encoded(BufferedImage image, String format) throws IOException {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        ImageIO.write(image, format, output);
        return output.toByteArray();
    }

    /** 400 × 200 : rouge sur les 100 px de gauche, vert au milieu, bleu sur les 100 px de droite. */
    private static BufferedImage threeBands() {
        BufferedImage image = new BufferedImage(400, 200, BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics = image.createGraphics();
        graphics.setColor(Color.RED);
        graphics.fillRect(0, 0, 100, 200);
        graphics.setColor(Color.GREEN);
        graphics.fillRect(100, 0, 200, 200);
        graphics.setColor(Color.BLUE);
        graphics.fillRect(300, 0, 100, 200);
        graphics.dispose();
        return image;
    }

    /** Un JPEG avec un bloc EXIF (APP1) inséré juste après son marqueur de début. */
    private static byte[] jpegWithExif() throws IOException {
        byte[] jpeg = encoded(threeBands(), "jpg");
        byte[] payload = "Exif\0\0GPS 36.8065N 10.1815E Appareil-Secret".getBytes(StandardCharsets.ISO_8859_1);
        int length = payload.length + 2;
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        output.write(jpeg, 0, 2);
        output.write(new byte[] {(byte) 0xFF, (byte) 0xE1, (byte) (length >> 8), (byte) length});
        output.write(payload);
        output.write(jpeg, 2, jpeg.length - 2);
        return output.toByteArray();
    }

    private static String codeOf(Throwable thrown) {
        return ((BusinessException) thrown).code();
    }

    @Test
    void aJpegBecomesASquarePngOf256PixelsWithoutItsExifMetadata() throws IOException {
        byte[] upload = jpegWithExif();
        assertThat(new String(upload, StandardCharsets.ISO_8859_1)).contains("Appareil-Secret");

        byte[] png = AvatarImages.squarePng(upload);

        BufferedImage result = ImageIO.read(new ByteArrayInputStream(png));
        assertThat(result.getWidth()).isEqualTo(256);
        assertThat(result.getHeight()).isEqualTo(256);
        assertThat(png[1]).isEqualTo((byte) 'P');
        String text = new String(png, StandardCharsets.ISO_8859_1);
        assertThat(text).doesNotContain("Exif", "GPS", "Appareil-Secret");
    }

    @Test
    void theSquareIsTakenFromTheCentre() throws IOException {
        // Le carré de 200 px au centre ne garde que la bande verte
        BufferedImage result =
                ImageIO.read(new ByteArrayInputStream(AvatarImages.squarePng(encoded(threeBands(), "png"))));

        for (int x : new int[] {5, 128, 250}) {
            Color pixel = new Color(result.getRGB(x, 128));
            assertThat(pixel.getGreen()).isGreaterThan(200);
            assertThat(pixel.getRed()).isLessThan(60);
            assertThat(pixel.getBlue()).isLessThan(60);
        }
    }

    @Test
    void onlyJpegAndPngOfAtMostTwoMegabytesAndFourThousandPixelsAreAccepted() throws IOException {
        byte[] gif = "GIF89a....".getBytes(StandardCharsets.ISO_8859_1);
        assertThatThrownBy(() -> AvatarImages.squarePng(gif))
                .satisfies(thrown -> assertThat(codeOf(thrown)).isEqualTo("IMAGE_FORMAT"));
        assertThatThrownBy(() -> AvatarImages.squarePng(new byte[AvatarImages.MAX_BYTES + 1]))
                .satisfies(thrown -> assertThat(codeOf(thrown)).isEqualTo("IMAGE_TOO_LARGE"));
        assertThatThrownBy(() -> AvatarImages.squarePng(new byte[0]))
                .satisfies(thrown -> assertThat(codeOf(thrown)).isEqualTo("EMPTY_IMAGE"));
        // Une image très large se refuse sur ses dimensions, avant d'être décodée
        byte[] wide = encoded(new BufferedImage(5000, 2, BufferedImage.TYPE_INT_RGB), "png");
        assertThatThrownBy(() -> AvatarImages.squarePng(wide))
                .satisfies(thrown -> assertThat(codeOf(thrown)).isEqualTo("IMAGE_TOO_BIG"));
        // La signature d'un PNG suivie de n'importe quoi ne se décode pas
        byte[] fake = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 1, 2, 3, 4};
        assertThatThrownBy(() -> AvatarImages.squarePng(fake))
                .satisfies(thrown -> assertThat(codeOf(thrown)).isEqualTo("IMAGE_UNREADABLE"));
    }
}

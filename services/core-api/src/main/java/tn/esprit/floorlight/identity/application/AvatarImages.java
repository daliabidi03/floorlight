package tn.esprit.floorlight.identity.application;

import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Iterator;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Le traitement d'une photo téléversée (EXT-102) : formats et taille vérifiés sur les octets eux-mêmes
 * (jamais sur le nom ni le type annoncé), dimensions lues avant tout décodage (une image piégée de
 * 100 000 px ne passe pas), recadrage carré au centre, réduction à 256 px, ré-encodage en PNG. Seuls
 * les pixels sont recopiés : les métadonnées EXIF (lieu, appareil, date) disparaissent.
 */
final class AvatarImages {

    /** 2 Mo au plus, comme la limite d'envoi (application.yml, nginx). */
    static final int MAX_BYTES = 2 * 1024 * 1024;
    /** Au-delà, l'image est refusée avant d'être décodée. */
    static final int MAX_DIMENSION = 4096;
    /** Le côté de la photo gardée. */
    static final int SIZE = 256;

    private static final byte[] JPEG_START = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF};
    private static final byte[] PNG_START = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'};

    private AvatarImages() {}

    /** Le PNG carré de 256 px, sans métadonnées, tiré d'un JPEG ou d'un PNG. */
    static byte[] squarePng(byte[] upload) {
        if (upload == null || upload.length == 0) {
            throw refused("EMPTY_IMAGE", "Le fichier est vide.");
        }
        if (upload.length > MAX_BYTES) {
            throw refused("IMAGE_TOO_LARGE", "La photo dépasse 2 Mo.");
        }
        if (!startsWith(upload, JPEG_START) && !startsWith(upload, PNG_START)) {
            throw refused("IMAGE_FORMAT", "Formats acceptés : JPEG ou PNG.");
        }
        BufferedImage source = decodeWithinLimits(upload);
        return encodePng(squareOf(source));
    }

    private static BufferedImage decodeWithinLimits(byte[] upload) {
        try (ImageInputStream input = ImageIO.createImageInputStream(new ByteArrayInputStream(upload))) {
            Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) {
                throw refused("IMAGE_FORMAT", "Formats acceptés : JPEG ou PNG.");
            }
            ImageReader reader = readers.next();
            try {
                reader.setInput(input, true, true);
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
                    throw refused("IMAGE_TOO_BIG", "La photo dépasse 4 096 px de côté.");
                }
                return reader.read(0);
            } finally {
                reader.dispose();
            }
        } catch (IOException | RuntimeException failure) {
            if (failure instanceof BusinessException business) {
                throw business;
            }
            throw refused("IMAGE_UNREADABLE", "Cette image n'a pas pu être lue.");
        }
    }

    /** Le plus grand carré au centre, réduit à 256 px, sur fond blanc (une transparence s'y pose). */
    private static BufferedImage squareOf(BufferedImage source) {
        int side = Math.min(source.getWidth(), source.getHeight());
        int left = (source.getWidth() - side) / 2;
        int top = (source.getHeight() - side) / 2;
        BufferedImage square = new BufferedImage(SIZE, SIZE, BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics = square.createGraphics();
        try {
            graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            graphics.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            graphics.setColor(java.awt.Color.WHITE);
            graphics.fillRect(0, 0, SIZE, SIZE);
            graphics.drawImage(source, 0, 0, SIZE, SIZE, left, top, left + side, top + side, null);
        } finally {
            graphics.dispose();
        }
        return square;
    }

    private static byte[] encodePng(BufferedImage image) {
        try {
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            ImageIO.write(image, "png", output);
            return output.toByteArray();
        } catch (IOException failure) {
            throw new IllegalStateException("encodage PNG impossible", failure);
        }
    }

    private static boolean startsWith(byte[] bytes, byte[] prefix) {
        if (bytes.length < prefix.length) {
            return false;
        }
        for (int index = 0; index < prefix.length; index++) {
            if (bytes[index] != prefix[index]) {
                return false;
            }
        }
        return true;
    }

    private static BusinessException refused(String code, String message) {
        return new BusinessException(Kind.INVALID_REQUEST, code, message);
    }
}

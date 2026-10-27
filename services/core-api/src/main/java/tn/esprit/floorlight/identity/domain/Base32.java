package tn.esprit.floorlight.identity.domain;

import java.io.ByteArrayOutputStream;
import java.util.Locale;

/**
 * Encodage Base32 (RFC 4648 §6), utilisé par les applications d'authentification pour les secrets
 * TOTP : 5 bits par caractère, alphabet A-Z et 2-7, complété par « = ».
 */
public final class Base32 {

    private static final String ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    private static final int BITS_PER_CHARACTER = 5;
    private static final int BITS_PER_BYTE = 8;
    private static final int CHARACTERS_PER_BLOCK = 8;
    private static final int FIVE_BIT_MASK = 0x1f;
    private static final int BYTE_MASK = 0xff;

    private Base32() {}

    public static String encode(byte[] data) {
        StringBuilder encoded = new StringBuilder();
        int buffer = 0;
        int bitsInBuffer = 0;
        for (byte value : data) {
            buffer = (buffer << BITS_PER_BYTE) | (value & BYTE_MASK);
            bitsInBuffer += BITS_PER_BYTE;
            while (bitsInBuffer >= BITS_PER_CHARACTER) {
                bitsInBuffer -= BITS_PER_CHARACTER;
                encoded.append(ALPHABET.charAt((buffer >> bitsInBuffer) & FIVE_BIT_MASK));
            }
        }
        if (bitsInBuffer > 0) {
            encoded.append(ALPHABET.charAt((buffer << (BITS_PER_CHARACTER - bitsInBuffer)) & FIVE_BIT_MASK));
        }
        while (encoded.length() % CHARACTERS_PER_BLOCK != 0) {
            encoded.append('=');
        }
        return encoded.toString();
    }

    /** Décode en ignorant le remplissage, les espaces et la casse (un utilisateur peut recopier le secret). */
    public static byte[] decode(String text) {
        String cleaned = text.replace("=", "").replace(" ", "").toUpperCase(Locale.ROOT);
        ByteArrayOutputStream decoded = new ByteArrayOutputStream();
        int buffer = 0;
        int bitsInBuffer = 0;
        for (char character : cleaned.toCharArray()) {
            int value = ALPHABET.indexOf(character);
            if (value < 0) {
                throw new IllegalArgumentException("Caractère Base32 invalide : " + character);
            }
            buffer = (buffer << BITS_PER_CHARACTER) | value;
            bitsInBuffer += BITS_PER_CHARACTER;
            if (bitsInBuffer >= BITS_PER_BYTE) {
                bitsInBuffer -= BITS_PER_BYTE;
                decoded.write((buffer >> bitsInBuffer) & BYTE_MASK);
            }
        }
        return decoded.toByteArray();
    }
}

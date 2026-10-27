package tn.esprit.floorlight.shared.infrastructure.persistence;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import tn.esprit.floorlight.shared.SensitiveText;
import tn.esprit.floorlight.shared.infrastructure.security.AesGcmFieldCipher;

/**
 * Convertisseur JPA appliqué automatiquement à chaque attribut de type {@link SensitiveText} : la
 * valeur est chiffrée en écrivant en base et déchiffrée en lisant (SEC-03, CLAUDE.md §11). Les
 * entités n'ont rien à faire : déclarer le champ en {@code SensitiveText} suffit.
 *
 * <p>Hibernate crée ce convertisseur par l'intermédiaire de Spring, qui lui fournit le chiffreur.
 */
@Converter(autoApply = true)
public class SensitiveTextConverter implements AttributeConverter<SensitiveText, byte[]> {

    private final AesGcmFieldCipher cipher;

    public SensitiveTextConverter(AesGcmFieldCipher cipher) {
        this.cipher = cipher;
    }

    @Override
    public byte[] convertToDatabaseColumn(SensitiveText attribute) {
        return attribute == null ? null : cipher.encrypt(attribute.value());
    }

    @Override
    public SensitiveText convertToEntityAttribute(byte[] databaseValue) {
        return databaseValue == null ? null : new SensitiveText(cipher.decrypt(databaseValue));
    }
}

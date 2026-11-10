package tn.esprit.floorlight.identity;

import java.util.Optional;
import java.util.UUID;

/** API publique du module Identité : l'adresse et le pseudonyme d'un compte actif, pour lui écrire (EXT-54). */
public interface MailContacts {

    /** Vide si le compte n'existe plus, n'est pas actif ou n'a pas d'adresse. */
    Optional<MailContact> contactOf(UUID userId);

    record MailContact(String email, String displayName) {}
}

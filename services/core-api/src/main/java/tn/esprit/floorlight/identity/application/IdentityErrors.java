package tn.esprit.floorlight.identity.application;

import java.util.List;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/** Erreurs de l'identité, avec leurs messages en français. */
final class IdentityErrors {

    private IdentityErrors() {}

    static BusinessException invalidToken() {
        return new BusinessException(
                Kind.INVALID_REQUEST, "TOKEN_INVALID", "Ce lien n'est plus valide : demandez-en un nouveau.");
    }

    static BusinessException passwordPolicy(List<String> violations) {
        return new BusinessException(
                Kind.INVALID_REQUEST,
                "PASSWORD_POLICY",
                "Le mot de passe ne respecte pas la politique de sécurité.",
                violations);
    }

    static BusinessException wrongPassword() {
        return new BusinessException(
                Kind.INVALID_REQUEST, "PASSWORD_INCORRECT", "Le mot de passe actuel est incorrect.");
    }

    static BusinessException wrongTotpCode() {
        return new BusinessException(
                Kind.INVALID_REQUEST, "TOTP_INVALID", "Code de double authentification incorrect ou déjà utilisé.");
    }

    static BusinessException userNotFound() {
        return new BusinessException(Kind.NOT_FOUND, "USER_NOT_FOUND", "Ce compte n'existe pas.");
    }

    static BusinessException providerUnavailable() {
        return new BusinessException(
                Kind.NOT_FOUND,
                "OIDC_PROVIDER_UNAVAILABLE",
                "Ce fournisseur n'est pas configuré sur cette plateforme.");
    }

    static BusinessException linkNotFound() {
        return new BusinessException(Kind.NOT_FOUND, "LINK_NOT_FOUND", "Aucune liaison de ce nom sur votre compte.");
    }

    static BusinessException lastWayIn() {
        return new BusinessException(
                Kind.RULE_VIOLATION,
                "LAST_WAY_IN",
                "C'est le seul moyen d'entrer dans votre compte : choisissez d'abord un mot de passe (« Mot de passe"
                        + " oublié ») ou reliez un autre fournisseur.");
    }

    static BusinessException sameEmail() {
        return new BusinessException(Kind.INVALID_REQUEST, "SAME_EMAIL", "C'est déjà l'adresse de votre compte.");
    }
}

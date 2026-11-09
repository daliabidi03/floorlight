/** Ce que dit la page de retour pour chaque issue de la connexion sociale (ADR-051 D2). */
export interface SocialOutcomeMessage {
  tone: "success" | "info" | "error";
  title: string;
  detail: string;
}

/** Les refus que le serveur nomme dans le fragment du retour (`outcome=failed&code=…`). */
const FAILURES: Record<string, Omit<SocialOutcomeMessage, "tone">> = {
  STATE_MISSING: {
    title: "Retour incomplet",
    detail: "Le fournisseur n'a pas renvoyé la demande attendue. Recommencez depuis Floorlight.",
  },
  REQUEST_EXPIRED: {
    title: "Demande expirée",
    detail: "La connexion doit se terminer dans les 10 minutes. Recommencez.",
  },
  OTHER_BROWSER: {
    title: "Autre navigateur",
    detail:
      "La connexion a commencé dans un autre navigateur ou un autre onglet privé. Recommencez ici.",
  },
  REFUSED: {
    title: "Accès refusé chez le fournisseur",
    detail: "Rien n'a été relié ni créé. Vous pouvez réessayer ou utiliser votre mot de passe.",
  },
  PROVIDER_ERROR: {
    title: "Identité non confirmée",
    detail: "Le fournisseur n'a pas pu confirmer votre identité. Réessayez dans un instant.",
  },
  EMAIL_MISSING: {
    title: "Adresse e-mail manquante",
    detail:
      "Le fournisseur n'a pas communiqué d'adresse e-mail : sans elle, aucun compte ne peut être créé.",
  },
  LINKED_ELSEWHERE: {
    title: "Déjà relié à un autre compte",
    detail: "Ce compte du fournisseur est déjà relié à un autre compte Floorlight.",
  },
};

const UNKNOWN_FAILURE = {
  title: "Connexion interrompue",
  detail: "La connexion n'a pas abouti. Recommencez depuis la page de connexion.",
};

/** Le message d'une issue sans ticket ; `null` si le fragment n'en nomme aucune. */
export function socialOutcomeOf(fragment: URLSearchParams): SocialOutcomeMessage | null {
  switch (fragment.get("outcome")) {
    case "link-pending":
      return {
        tone: "info",
        title: "Confirmez la liaison par e-mail",
        detail: `Un lien vient de partir à l'adresse de votre compte (${fragment.get("email") ?? "votre adresse"}). La liaison n'existe qu'après l'avoir ouvert.`,
      };
    case "account-pending":
      return {
        tone: "info",
        title: "Compte créé : confirmez votre adresse",
        detail:
          "Le fournisseur ne garantit pas votre adresse e-mail. Ouvrez le lien reçu pour activer le compte, puis reconnectez-vous.",
      };
    case "already-linked":
      return {
        tone: "success",
        title: "Déjà relié",
        detail: "Ce compte du fournisseur est déjà relié au vôtre.",
      };
    case "failed":
      return { tone: "error", ...(FAILURES[fragment.get("code") ?? ""] ?? UNKNOWN_FAILURE) };
    default:
      return null;
  }
}

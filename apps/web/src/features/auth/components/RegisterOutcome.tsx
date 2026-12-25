import { Link } from "react-router";

import { Notice } from "@/shared/ui/Notice";

/** Ce qui suit l'inscription : un lien à ouvrir, ou la connexion directe sur un site sans messagerie. */
export function RegisterOutcome({
  email,
  needsConfirmation,
}: {
  email: string;
  needsConfirmation: boolean;
}) {
  if (!needsConfirmation) {
    return (
      <Notice tone="success" title="Inscription enregistrée">
        <p>
          Si <strong>{email}</strong> n'avait pas encore de compte, il est prêt.{" "}
          <Link to="/login" className="underline">
            Connectez-vous
          </Link>{" "}
          avec le mot de passe choisi.
        </p>
      </Notice>
    );
  }
  return (
    <Notice tone="success" title="Vérifiez votre boîte aux lettres">
      <p>
        Si l'adresse <strong>{email}</strong> est valide, un lien de confirmation vient d'y être
        envoyé (valable 24 heures). Ouvrez-le pour activer votre compte, puis connectez-vous.
      </p>
    </Notice>
  );
}

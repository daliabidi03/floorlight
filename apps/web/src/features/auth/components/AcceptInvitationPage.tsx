import { Link } from "react-router";

import { useAcceptInvitation } from "@/shared/lib/api/generated/core-api";
import { Notice } from "@/shared/ui/Notice";

import { useTokenFromLink } from "../hooks/useTokenFromLink";
import { AuthPanel } from "./AuthPanel";
import { NewPasswordForm } from "./NewPasswordForm";

/** Collaborateur invité par un administrateur (CTX-01) : il choisit son mot de passe et active son compte. */
export function AcceptInvitationPage() {
  const token = useTokenFromLink();
  const accept = useAcceptInvitation();

  return (
    <AuthPanel
      title="Activer mon compte collaborateur"
      description="Un administrateur vous a invité sur Floorlight. Choisissez votre mot de passe."
    >
      {token === null && (
        <Notice tone="error" title="Lien incomplet">
          Ouvrez le lien tel qu'il figure dans l'e-mail d'invitation, ou demandez à l'administrateur
          de vous le renvoyer.
        </Notice>
      )}
      {token !== null && accept.isSuccess && (
        <Notice tone="success" title="Compte activé">
          <p>
            <Link to="/login" className="underline">
              Connectez-vous
            </Link>{" "}
            avec votre adresse et le mot de passe choisi.
          </p>
        </Notice>
      )}
      {token !== null && !accept.isSuccess && (
        <NewPasswordForm
          submitLabel="Activer mon compte"
          onSubmit={(password) => accept.mutateAsync({ data: { token, password } })}
        />
      )}
    </AuthPanel>
  );
}

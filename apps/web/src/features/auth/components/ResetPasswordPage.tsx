import { Link } from "react-router";

import { useConfirmPasswordReset } from "@/shared/lib/api/generated/core-api";
import { Notice } from "@/shared/ui/Notice";

import { useTokenFromLink } from "../hooks/useTokenFromLink";
import { AuthPanel } from "./AuthPanel";
import { NewPasswordForm } from "./NewPasswordForm";

/** Nouveau mot de passe depuis le lien reçu ; toutes les sessions ouvertes sont fermées (SEC-01). */
export function ResetPasswordPage() {
  const token = useTokenFromLink();
  const confirm = useConfirmPasswordReset();

  return (
    <AuthPanel title="Nouveau mot de passe">
      {token === null && (
        <Notice tone="error" title="Lien incomplet">
          <p>
            Ouvrez le lien tel qu'il figure dans l'e-mail reçu, ou{" "}
            <Link to="/forgot-password" className="underline">
              demandez-en un nouveau
            </Link>
            .
          </p>
        </Notice>
      )}
      {token !== null && confirm.isSuccess && (
        <Notice tone="success" title="Mot de passe modifié">
          <p>
            Vos autres sessions ont été fermées.{" "}
            <Link to="/login" className="underline">
              Connectez-vous
            </Link>{" "}
            avec votre nouveau mot de passe.
          </p>
        </Notice>
      )}
      {token !== null && !confirm.isSuccess && (
        <NewPasswordForm
          submitLabel="Enregistrer le nouveau mot de passe"
          onSubmit={(newPassword) => confirm.mutateAsync({ data: { token, newPassword } })}
        />
      )}
    </AuthPanel>
  );
}

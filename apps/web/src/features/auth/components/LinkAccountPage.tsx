import { Link } from "react-router";

import { useConfirmAccountLink } from "@/shared/lib/api/generated/core-api";
import { Notice } from "@/shared/ui/Notice";

import { useConfirmationLink } from "../hooks/useConfirmationLink";
import { useSession } from "../hooks/useSession";
import { AuthPanel } from "./AuthPanel";
import { ProblemNotice } from "./ProblemNotice";

/** Lien reçu par e-mail : la liaison d'un fournisseur n'existe qu'après son ouverture (ADR-051 D2). */
export function LinkAccountPage() {
  const status = useSession();
  const { token, isPending, isSuccess, problem } = useConfirmationLink(useConfirmAccountLink());

  return (
    <AuthPanel title="Confirmation de la liaison">
      <div aria-live="polite" className="flex flex-col gap-4">
        {token === null && (
          <Notice tone="error" title="Lien incomplet">
            Ouvrez le lien tel qu'il figure dans l'e-mail reçu, ou relancez la liaison depuis votre
            profil.
          </Notice>
        )}
        {isPending && <p role="status">Confirmation en cours…</p>}
        {isSuccess && (
          <Notice tone="success" title="Compte relié">
            <p>
              Vous pouvez désormais vous connecter avec ce fournisseur.{" "}
              <Link to={status === "authenticated" ? "/profile" : "/login"} className="underline">
                {status === "authenticated" ? "Revenir à mon profil" : "Se connecter"}
              </Link>
            </p>
          </Notice>
        )}
        {problem !== null && <ProblemNotice problem={problem} />}
      </div>
    </AuthPanel>
  );
}

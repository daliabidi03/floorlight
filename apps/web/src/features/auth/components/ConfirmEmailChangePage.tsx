import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Link } from "react-router";

import { useConfirmEmailChange } from "@/shared/lib/api/generated/core-api";
import { Notice } from "@/shared/ui/Notice";

import { useConfirmationLink } from "../hooks/useConfirmationLink";
import { useSession } from "../hooks/useSession";
import { AuthPanel } from "./AuthPanel";
import { ProblemNotice } from "./ProblemNotice";

/** Lien reçu à la nouvelle adresse : le changement n'a lieu qu'après son ouverture (EXT-52). */
export function ConfirmEmailChangePage() {
  const status = useSession();
  const queryClient = useQueryClient();
  const { token, isPending, isSuccess, problem } = useConfirmationLink(useConfirmEmailChange());

  useEffect(() => {
    // Le profil affiché ailleurs (menu du compte) relit la nouvelle adresse
    if (isSuccess) {
      void queryClient.invalidateQueries();
    }
  }, [isSuccess, queryClient]);

  return (
    <AuthPanel title="Confirmation de la nouvelle adresse">
      <div aria-live="polite" className="flex flex-col gap-4">
        {token === null && (
          <Notice tone="error" title="Lien incomplet">
            Ouvrez le lien tel qu'il figure dans l'e-mail reçu, ou redemandez le changement depuis
            votre profil.
          </Notice>
        )}
        {isPending && <p role="status">Confirmation en cours…</p>}
        {isSuccess && (
          <Notice tone="success" title="Adresse modifiée">
            <p>
              Utilisez désormais cette adresse pour vous connecter.{" "}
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

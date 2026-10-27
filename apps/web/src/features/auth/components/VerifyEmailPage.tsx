import { useEffect, useRef } from "react";
import { Link } from "react-router";

import { useVerifyEmail } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Notice } from "@/shared/ui/Notice";

import { useTokenFromLink } from "../hooks/useTokenFromLink";
import { AuthPanel } from "./AuthPanel";
import { ProblemNotice } from "./ProblemNotice";
import { ResendVerificationForm } from "./ResendVerificationForm";

/** Lien de confirmation reçu par e-mail : l'adresse est confirmée dès l'ouverture de la page (SEC-01). */
export function VerifyEmailPage() {
  const token = useTokenFromLink();
  const verify = useVerifyEmail();
  const hasStarted = useRef(false);

  useEffect(() => {
    // Une seule tentative, même quand React rejoue les effets en développement : le lien ne sert qu'une fois.
    if (token !== null && !hasStarted.current) {
      hasStarted.current = true;
      verify.mutate({ data: { token } });
    }
  }, [token, verify]);

  return (
    <AuthPanel title="Confirmation de l'adresse e-mail">
      <div aria-live="polite" className="flex flex-col gap-4">
        {token === null && (
          <Notice tone="error" title="Lien incomplet">
            Ouvrez le lien tel qu'il figure dans l'e-mail reçu, ou demandez-en un nouveau.
          </Notice>
        )}
        {verify.isPending && <p role="status">Confirmation en cours…</p>}
        {verify.isSuccess && (
          <Notice tone="success" title="Adresse confirmée">
            <p>
              Votre compte est actif.{" "}
              <Link to="/login" className="underline">
                Connectez-vous
              </Link>{" "}
              pour commencer.
            </p>
          </Notice>
        )}
        {verify.isError && <ProblemNotice problem={toProblem(verify.error)} />}
        {(token === null || verify.isError) && <ResendVerificationForm />}
      </div>
    </AuthPanel>
  );
}

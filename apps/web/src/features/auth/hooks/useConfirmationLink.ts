import { useEffect, useRef } from "react";

import { type ProblemDetails, toProblem } from "@/shared/lib/api/problem";

import { useTokenFromLink } from "./useTokenFromLink";

interface ConfirmationMutation {
  mutate: (variables: { data: { token: string } }) => void;
  isPending: boolean;
  isSuccess: boolean;
  isError: boolean;
  error: unknown;
}

interface ConfirmationLink {
  token: string | null;
  isPending: boolean;
  isSuccess: boolean;
  problem: ProblemDetails | null;
}

/**
 * Un lien de confirmation reçu par e-mail (liaison d'un compte, nouvelle adresse) : le jeton est
 * envoyé une seule fois dès l'ouverture de la page, même quand React rejoue les effets.
 */
export function useConfirmationLink(mutation: ConfirmationMutation): ConfirmationLink {
  const token = useTokenFromLink();
  const hasStarted = useRef(false);

  useEffect(() => {
    if (token !== null && !hasStarted.current) {
      hasStarted.current = true;
      mutation.mutate({ data: { token } });
    }
  }, [token, mutation]);

  return {
    token,
    isPending: mutation.isPending,
    isSuccess: mutation.isSuccess,
    problem: mutation.isError ? toProblem(mutation.error) : null,
  };
}

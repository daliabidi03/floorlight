import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";

import { type LoginResponse, completeOidcLogin } from "@/shared/lib/api/generated/core-api";
import { type ProblemDetails, toProblem } from "@/shared/lib/api/problem";
import { successOf } from "@/shared/lib/api/success";
import { useSessionStore } from "@/shared/lib/session-store";

import { takeSocialRedirection } from "../utils/social-redirection";
import { useSession } from "./useSession";

interface SocialTicket {
  isExchanging: boolean;
  /** Défi de la double authentification, quand elle est activée sur le compte. */
  challengeToken: string | null;
  problem: ProblemDetails | null;
  /** Termine la connexion (réponse du ticket ou du code à 6 chiffres). */
  finish: (response: LoginResponse) => void;
}

/**
 * Le ticket à usage unique du retour d'un fournisseur (ADR-051 D1), échangé comme une connexion
 * ordinaire. L'échange attend la fin de la restauration de session : un ancien cookie refusé ne
 * doit pas fermer la session que le ticket vient d'ouvrir.
 */
export function useSocialTicket(ticket: string | null): SocialTicket {
  const status = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const startSession = useSessionStore((state) => state.startSession);
  const [redirection] = useState(takeSocialRedirection);
  const [isExchanging, setExchanging] = useState(ticket !== null);
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);
  const hasStarted = useRef(false);

  function finish(response: LoginResponse) {
    if (response.status === "TOTP_REQUIRED" && response.challengeToken !== null) {
      setChallengeToken(response.challengeToken);
      return;
    }
    if (response.accessToken !== null) {
      startSession(response.accessToken);
      void queryClient.invalidateQueries();
      void navigate(redirection, { replace: true });
    }
  }

  useEffect(() => {
    // Une seule tentative, même quand React rejoue les effets : le ticket ne sert qu'une fois
    if (ticket === null || status === "checking" || hasStarted.current) {
      return;
    }
    hasStarted.current = true;
    completeOidcLogin({ ticket })
      .then((response) => {
        finish(successOf(response).data);
      })
      .catch((error: unknown) => {
        setProblem(toProblem(error));
      })
      .finally(() => {
        setExchanging(false);
      });
  });

  return { isExchanging, challengeToken, problem, finish };
}

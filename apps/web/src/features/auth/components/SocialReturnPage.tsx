import { Link, useNavigate } from "react-router";

import { Notice } from "@/shared/ui/Notice";

import { useLinkFragment } from "../hooks/useLinkFragment";
import { useSession } from "../hooks/useSession";
import { useSocialTicket } from "../hooks/useSocialTicket";
import { socialOutcomeOf } from "../utils/social-outcomes";
import { AuthPanel } from "./AuthPanel";
import { ProblemNotice } from "./ProblemNotice";
import { TotpLoginForm } from "./TotpLoginForm";

/**
 * Le retour d'un fournisseur (EXT-50, ADR-051 D1) : un ticket à échanger, ou l'issue de la demande
 * (liaison à confirmer par e-mail, compte à activer, refus).
 */
export function SocialReturnPage() {
  const fragment = useLinkFragment();
  const ticket = fragment.get("ticket");
  const outcome = socialOutcomeOf(fragment);
  const status = useSession();
  const navigate = useNavigate();
  const { isExchanging, challengeToken, problem, finish } = useSocialTicket(ticket);
  const isSignedIn = status === "authenticated";

  return (
    <AuthPanel
      title="Connexion avec un fournisseur"
      footer={
        <p>
          {isSignedIn ? (
            <Link to="/profile" className="underline hover:text-text">
              Revenir à mon profil
            </Link>
          ) : (
            <Link to="/login" className="underline hover:text-text">
              Revenir à la connexion
            </Link>
          )}
        </p>
      }
    >
      <div aria-live="polite" className="flex flex-col gap-4">
        {ticket === null && outcome === null && (
          <Notice tone="error" title="Retour incomplet">
            Cette page s'ouvre au retour d'un fournisseur. Recommencez depuis la page de connexion.
          </Notice>
        )}
        {isExchanging && <p role="status">Connexion en cours…</p>}
        {problem !== null && <ProblemNotice problem={problem} />}
        {challengeToken !== null && (
          <TotpLoginForm
            challengeToken={challengeToken}
            onAuthenticated={finish}
            onRestart={() => {
              void navigate("/login", { replace: true });
            }}
          />
        )}
        {outcome !== null && (
          <Notice tone={outcome.tone} title={outcome.title}>
            {outcome.detail}
          </Notice>
        )}
      </div>
    </AuthPanel>
  );
}

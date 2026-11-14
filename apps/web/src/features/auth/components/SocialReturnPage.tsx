import { Link, useNavigate } from "react-router";

import { Notice } from "@/shared/ui/Notice";

import { useLinkFragment } from "../hooks/useLinkFragment";
import { useSession } from "../hooks/useSession";
import { useSocialTicket } from "../hooks/useSocialTicket";
import { socialOutcomeOf } from "../utils/social-outcomes";
import { AuthPanel } from "./AuthPanel";
import { ProblemNotice } from "./ProblemNotice";
import { SocialEmailForm } from "./SocialEmailForm";
import { TotpLoginForm } from "./TotpLoginForm";

/**
 * Le retour d'un fournisseur (EXT-50, ADR-051 D1) : un ticket à échanger, l'adresse à saisir quand
 * le fournisseur n'en donne pas (EXT-95), ou l'issue de la demande (liaison à confirmer par e-mail,
 * compte à activer, refus).
 */
export function SocialReturnPage() {
  const fragment = useLinkFragment();
  const ticket = fragment.get("ticket");
  const outcome = socialOutcomeOf(fragment);
  // Le fournisseur n'a donné aucune adresse : la personne saisit la sienne (EXT-95)
  const emailRequest = fragment.get("outcome") === "email-needed" ? fragment.get("request") : null;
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
        {ticket === null && outcome === null && emailRequest === null && (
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
        {emailRequest !== null && <SocialEmailForm request={emailRequest} />}
        {outcome !== null && (
          <Notice tone={outcome.tone} title={outcome.title}>
            {outcome.detail}
          </Notice>
        )}
      </div>
    </AuthPanel>
  );
}

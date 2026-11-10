import { KeyRound } from "lucide-react";

import { Button } from "@/shared/ui/Button";

import { useSocialLogin } from "../hooks/useSocialLogin";
import { ProblemNotice } from "./ProblemNotice";

interface SocialLoginButtonsProps {
  /** L'écran à ouvrir après la connexion. */
  redirection: string;
}

/**
 * Un bouton par fournisseur configuré (EXT-50) : Google, Microsoft, Apple ou le fournisseur de test
 * local. Sans clés, un fournisseur n'a pas de bouton (ADR-051 D4) ; sans aucun, rien ne s'affiche.
 */
export function SocialLoginButtons({ redirection }: SocialLoginButtonsProps) {
  const { providers, startingProvider, problem, start } = useSocialLogin(redirection);
  if (providers.length === 0) {
    return null;
  }
  return (
    <section aria-label="Se connecter avec un fournisseur" className="flex flex-col gap-3">
      {providers.map((provider) => (
        <Button
          key={provider.code}
          variant="secondary"
          icon={<KeyRound size={16} aria-hidden="true" />}
          disabled={startingProvider !== null}
          onClick={() => {
            void start(provider.code);
          }}
        >
          {startingProvider === provider.code
            ? `Ouverture de ${provider.label}…`
            : `Continuer avec ${provider.label}`}
        </Button>
      ))}
      {problem !== null && <ProblemNotice problem={problem} />}
      <p className="text-xs text-text-muted">
        Un compte existant n'est relié que si le fournisseur garantit l'adresse e-mail.
      </p>
      {/* Écran partagé (EXT-67) : le fournisseur d'abord, puis l'adresse e-mail */}
      <p className="flex items-center gap-3 text-sm text-text-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-border" />
        ou avec votre adresse e-mail
        <span className="h-px flex-1 bg-border" />
      </p>
    </section>
  );
}

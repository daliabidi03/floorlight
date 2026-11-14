import { useState } from "react";

import { Button } from "@/shared/ui/Button";

import { useSocialLogin } from "../hooks/useSocialLogin";
import { ProblemNotice } from "./ProblemNotice";
import { ProviderMark } from "./ProviderMark";

interface SocialLoginButtonsProps {
  /** L'écran à ouvrir après la connexion. */
  redirection: string;
}

/** Ce que dit un bouton dont le fournisseur n'a pas encore ses clés (EXT-95). */
export const NOT_ACTIVATED = "Ce fournisseur n'est pas encore activé.";

/**
 * Les boutons des fournisseurs (EXT-50, EXT-95) : Google, Microsoft, Facebook et X toujours ; Apple
 * s'il est activé. Un fournisseur sans clés garde son bouton, qui dit « Ce fournisseur n'est pas
 * encore activé » au lieu de partir. Un seul logo et « Continuer avec … » (EXT-99), un par
 * ligne ; sur un écran bas (760 px au plus), les quatre logos sur une ligne, pour que la page tienne
 * sans défilement : le nom reste dans le nom du bouton.
 */
export function SocialLoginButtons({ redirection }: SocialLoginButtonsProps) {
  const { providers, startingProvider, problem, start } = useSocialLogin(redirection);
  const [inactive, setInactive] = useState<string | null>(null);
  return (
    <section aria-label="Se connecter avec un fournisseur" className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-2 [@media(max-height:760px)]:grid-cols-4">
        {providers.map((provider) => (
          <Button
            key={provider.code}
            variant="secondary"
            aria-label={`Continuer avec ${provider.label}`}
            disabled={startingProvider !== null}
            className="min-w-0 gap-1.5 px-2 text-sm"
            onClick={() => {
              if (provider.isEnabled) {
                setInactive(null);
                void start(provider.code);
              } else {
                setInactive(provider.label);
              }
            }}
          >
            <ProviderMark code={provider.code} />
            {/* Un seul logo, puis « Continuer avec … » (EXT-99) ; sur un écran bas, le logo seul */}
            <span className="truncate [@media(max-height:760px)]:sr-only">
              {startingProvider === provider.code
                ? "Ouverture…"
                : `Continuer avec ${provider.label}`}
            </span>
          </Button>
        ))}
      </div>
      <p role="status" className="text-sm empty:hidden">
        {inactive === null ? "" : `${inactive} : ${NOT_ACTIVATED}`}
      </p>
      {problem !== null && <ProblemNotice problem={problem} />}
      <p
        className="auth-separator flex items-center gap-3 text-sm text-text-muted"
        aria-hidden="true"
      >
        <span className="h-px flex-1 bg-border" />
        ou avec votre adresse e-mail
        <span className="h-px flex-1 bg-border" />
      </p>
    </section>
  );
}

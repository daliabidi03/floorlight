import { Tooltip } from "radix-ui";
import { useState } from "react";

import { classNames } from "@/shared/lib/class-names";

import { useSocialLogin } from "../hooks/useSocialLogin";
import { ProblemNotice } from "./ProblemNotice";
import { ProviderMark } from "./ProviderMark";

interface SocialLoginButtonsProps {
  /** L'écran à ouvrir après la connexion. */
  redirection: string;
}

/** Ce que dit un bouton dont le fournisseur n'a pas encore ses clés (EXT-95). */
export const NOT_ACTIVATED = "Ce fournisseur n'est pas encore activé.";

/** L'infobulle s'ouvre vite : le nom du fournisseur est la seule chose qu'elle dit. */
const TOOLTIP_DELAY_MS = 200;

/**
 * Les boutons des fournisseurs (EXT-50, EXT-95, ADR-077) : Google, Microsoft, Facebook et X
 * toujours ; Apple s'il est activé. Des logos seuls, en couleur, côte à côte, de la même taille
 * (44 px), chacun avec son nom pour les lecteurs d'écran (« Continuer avec Google ») et en
 * infobulle au survol et au clavier. Un fournisseur sans clés garde son bouton, qui dit « Ce
 * fournisseur n'est pas encore activé » au lieu de partir.
 */
export function SocialLoginButtons({ redirection }: SocialLoginButtonsProps) {
  const { providers, startingProvider, problem, start } = useSocialLogin(redirection);
  const [inactive, setInactive] = useState<string | null>(null);
  return (
    <section aria-label="Se connecter avec un fournisseur" className="flex flex-col gap-3">
      <Tooltip.Provider delayDuration={TOOLTIP_DELAY_MS}>
        <ul className="flex flex-wrap items-center justify-center gap-3">
          {providers.map((provider) => {
            const name = `Continuer avec ${provider.label}`;
            const isStarting = startingProvider === provider.code;
            return (
              <li key={provider.code}>
                <Tooltip.Root>
                  <Tooltip.Trigger asChild>
                    <button
                      type="button"
                      aria-label={name}
                      aria-busy={isStarting}
                      disabled={startingProvider !== null}
                      onClick={() => {
                        if (provider.isEnabled) {
                          setInactive(null);
                          void start(provider.code);
                        } else {
                          setInactive(provider.label);
                        }
                      }}
                      className={classNames(
                        "inline-flex size-11 items-center justify-center rounded-field transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent enabled:hover:-translate-y-px disabled:opacity-60",
                        isStarting && "animate-pulse",
                      )}
                    >
                      <ProviderMark code={provider.code} />
                    </button>
                  </Tooltip.Trigger>
                  <Tooltip.Portal>
                    <Tooltip.Content
                      side="top"
                      sideOffset={6}
                      className="z-50 rounded-field border border-border bg-surface-2 px-3 py-1.5 text-sm text-text"
                    >
                      {isStarting ? "Ouverture…" : name}
                    </Tooltip.Content>
                  </Tooltip.Portal>
                </Tooltip.Root>
              </li>
            );
          })}
        </ul>
      </Tooltip.Provider>
      <p role="status" className="text-center text-sm empty:hidden">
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

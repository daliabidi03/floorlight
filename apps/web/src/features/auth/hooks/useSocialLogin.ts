import { useState } from "react";
import { useLoaderData } from "react-router";

import {
  startOidcLogin,
  useListOidcProviders,
  type OidcProviderResponse,
} from "@/shared/lib/api/generated/core-api";
import { type ProblemDetails, toProblem } from "@/shared/lib/api/problem";
import { successOf } from "@/shared/lib/api/success";
import { leaveForProvider } from "@/shared/lib/leave-for-provider";

import type { loadSocialProviders } from "../api/load-social-providers";
import { rememberSocialRedirection } from "../utils/social-redirection";

/** La liste des fournisseurs change seulement quand l'administrateur relance la plateforme. */
const PROVIDERS_STALE_TIME_MS = 5 * 60_000;

interface SocialLogin {
  providers: OidcProviderResponse[];
  /** Le fournisseur dont la connexion démarre, le temps de quitter la page. */
  startingProvider: string | null;
  problem: ProblemDetails | null;
  start: (provider: string) => Promise<void>;
}

/**
 * La connexion avec un fournisseur (EXT-50, ADR-051 D1) : la liste des fournisseurs configurés, et
 * le départ vers le fournisseur choisi. Une liste illisible n'en montre aucun : la connexion par
 * mot de passe reste là.
 */
export function useSocialLogin(redirection: string): SocialLogin {
  // Lue par le chargeur de la page avant son affichage ; sinon (trop lente), par la requête
  const preloaded = useLoaderData<typeof loadSocialProviders>();
  const query = useListOidcProviders({
    query: { staleTime: PROVIDERS_STALE_TIME_MS, enabled: preloaded === null },
  });
  const [startingProvider, setStartingProvider] = useState<string | null>(null);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);

  async function start(provider: string): Promise<void> {
    setProblem(null);
    setStartingProvider(provider);
    try {
      const response = successOf(await startOidcLogin(provider));
      rememberSocialRedirection(redirection);
      leaveForProvider(response.data.authorizationUrl);
    } catch (error) {
      setProblem(toProblem(error));
      setStartingProvider(null);
    }
  }

  const providers = preloaded ?? (query.data?.status === 200 ? query.data.data : []);
  return { providers, startingProvider, problem, start };
}

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import {
  type ExternalIdentityResponse,
  getListMyExternalIdentitiesQueryKey,
  type OidcProviderResponse,
  startAccountLink,
  useListMyExternalIdentities,
  useListOidcProviders,
  useUnlinkExternalIdentity,
} from "@/shared/lib/api/generated/core-api";
import { type ProblemDetails, toProblem } from "@/shared/lib/api/problem";
import { successOf } from "@/shared/lib/api/success";
import { leaveForProvider } from "@/shared/lib/leave-for-provider";
import { pageOriginHeaders } from "@/shared/lib/page-origin";

/** Un fournisseur configuré, avec la liaison du compte s'il y en a une. */
export interface LinkableProvider {
  provider: OidcProviderResponse;
  link: ExternalIdentityResponse | null;
}

interface LinkedAccounts {
  isLoading: boolean;
  isError: boolean;
  rows: LinkableProvider[];
  /** Liaisons d'un fournisseur qui n'a plus ses clés : elles restent visibles et se délient. */
  orphanLinks: ExternalIdentityResponse[];
  problem: ProblemDetails | null;
  busyProvider: string | null;
  link: (provider: string) => Promise<void>;
  unlink: (linkId: string) => void;
  isUnlinking: boolean;
}

/**
 * Les comptes reliés du profil (EXT-50) : relier un fournisseur (toujours confirmé par un lien reçu
 * à l'adresse du compte, ADR-051 D2) ou le délier.
 */
export function useLinkedAccounts(): LinkedAccounts {
  const queryClient = useQueryClient();
  const providers = useListOidcProviders();
  const links = useListMyExternalIdentities();
  const [problem, setProblem] = useState<ProblemDetails | null>(null);
  const [busyProvider, setBusyProvider] = useState<string | null>(null);
  const unlinkRequest = useUnlinkExternalIdentity({
    mutation: {
      onMutate: () => {
        setProblem(null);
      },
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: getListMyExternalIdentitiesQueryKey() }),
      onError: (error) => {
        setProblem(toProblem(error));
      },
    },
  });

  async function link(provider: string): Promise<void> {
    setProblem(null);
    setBusyProvider(provider);
    try {
      const response = successOf(await startAccountLink(provider, pageOriginHeaders()));
      leaveForProvider(response.data.authorizationUrl);
    } catch (error) {
      setProblem(toProblem(error));
      setBusyProvider(null);
    }
  }

  const configured = providers.data?.status === 200 ? providers.data.data : [];
  const existing = links.data?.status === 200 ? links.data.data : [];
  const rows = configured.map((provider) => ({
    provider,
    link: existing.find((candidate) => candidate.provider === provider.code) ?? null,
  }));
  const orphanLinks = existing.filter(
    (candidate) => !configured.some((provider) => provider.code === candidate.provider),
  );

  return {
    isLoading: providers.isLoading || links.isLoading,
    isError: providers.isError || links.isError,
    rows,
    orphanLinks,
    problem,
    busyProvider,
    link,
    unlink: (linkId) => {
      unlinkRequest.mutate({ linkId });
    },
    isUnlinking: unlinkRequest.isPending,
  };
}

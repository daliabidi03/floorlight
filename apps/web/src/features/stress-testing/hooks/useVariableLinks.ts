import { useEffect, useEffectEvent } from "react";

import {
  type DerivedScenarioResponse,
  type DeriveRequest,
  type ShockVariable,
  useDeriveScenario,
  useListVariableLinks,
} from "@/shared/lib/api/generated/risk-lab";
import { toProblem } from "@/shared/lib/api/problem";

import { mergeDerived, type ShockPaths, toDeriveRequest } from "../utils/scenario-editor";

/** Les relations sont recalculées à une mise en ligne, pas pendant une visite. */
const LINKS_STALE_TIME_MS = 30 * 60_000;

/** Les liens entre variables, retenus ou non, avec leur source et leur qualité (EXT-166). */
export function useVariableLinks() {
  const query = useListVariableLinks({ query: { staleTime: LINKS_STALE_TIME_MS } });
  return {
    links: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Une pause du curseur suffit : la déduction ne part pas à chaque cran. */
const DERIVE_DELAY_MS = 400;

/**
 * Les variables déduites suivent les chocs de l'auteur (EXT-167) : après chaque pause, le modèle
 * complète les chocs par les relations retenues. Aucune requête tant que l'auteur n'a rien fixé.
 */
export function useLinkedShocks(
  horizon: number,
  inputs: ShockPaths,
  locked: readonly ShockVariable[],
  isReady: boolean,
  onDerived: (paths: ShockPaths, deduced: ShockVariable[]) => void,
) {
  const { mutate, isPending, error } = useDeriveScenario();
  const request = toDeriveRequest(horizon, inputs, locked);
  const requestKey = JSON.stringify(request);
  // Les chocs de l'auteur au moment de la réponse, pas à celui de la demande
  const complete = useEffectEvent((derived: DerivedScenarioResponse | null) => {
    onDerived(
      derived === null ? inputs : mergeDerived(inputs, derived),
      derived?.derivedVariables ?? [],
    );
  });
  useEffect(() => {
    // Sans les liens, le modèle ne sait pas ce qui se déduit : rien ne part
    if (!isReady) {
      return undefined;
    }
    const data = JSON.parse(requestKey) as DeriveRequest;
    if (data.shocks.length === 0) {
      complete(null);
      return undefined;
    }
    const timer = setTimeout(() => {
      mutate(
        { data },
        {
          onSuccess: (response) => {
            if (response.status === 200) {
              complete(response.data);
            }
          },
        },
      );
    }, DERIVE_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [requestKey, mutate, isReady]);
  return { isDeriving: isPending, problem: error === null ? null : toProblem(error) };
}

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";

import {
  getListReservingStudiesQueryKey,
  getListRuinSimulationsQueryKey,
  type ReservingRequest,
  type RuinRequest,
  useListActuarialStudies,
  useListReservingStudies,
  useListRuinSimulations,
  useListTriangles,
  useStartReservingStudy,
  useStartRuinSimulation,
} from "@/shared/lib/api/generated/risk-lab";
import { toProblem } from "@/shared/lib/api/problem";

/** Les triangles disponibles, publiés ou synthétique (ACT-04). */
export function useTriangles() {
  const query = useListTriangles();
  return {
    triangles: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Mes études de provisionnement, de la plus récente à la plus ancienne. */
export function useReservingStudies() {
  const query = useListReservingStudies();
  return {
    studies: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Provisionner un triangle : un calcul long, suivi par son job. */
export function useStartReserving() {
  const queryClient = useQueryClient();
  const [jobId, setJobId] = useState<string | null>(null);
  const mutation = useStartReservingStudy({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 202) {
          setJobId(response.data.jobId);
        }
      },
    },
  });
  const refresh = useCallback(
    () => void queryClient.invalidateQueries({ queryKey: getListReservingStudiesQueryKey() }),
    [queryClient],
  );
  return {
    start: (data: ReservingRequest) => {
      mutation.mutate({ data });
    },
    isStarting: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error),
    jobId,
    refresh,
  };
}

/** Mes simulations de ruine, de la plus récente à la plus ancienne. */
export function useRuinStudies() {
  const query = useListRuinSimulations();
  return {
    studies: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Simuler la ruine d'un produit : un calcul long, suivi par son job. */
export function useStartRuin() {
  const queryClient = useQueryClient();
  const [jobId, setJobId] = useState<string | null>(null);
  const mutation = useStartRuinSimulation({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 202) {
          setJobId(response.data.jobId);
        }
      },
    },
  });
  const refresh = useCallback(
    () => void queryClient.invalidateQueries({ queryKey: getListRuinSimulationsQueryKey() }),
    [queryClient],
  );
  return {
    start: (data: RuinRequest) => {
      mutation.mutate({ data });
    },
    isStarting: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error),
    jobId,
    refresh,
  };
}

/** Toutes mes études actuarielles, pour Mes analyses (UI-09). */
export function useActuarialStudies(isEnabled = true) {
  const query = useListActuarialStudies({ query: { enabled: isEnabled } });
  return {
    studies: query.data?.status === 200 ? query.data.data : null,
    isLoading: isEnabled && query.isPending,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

import { useQuery } from "@tanstack/react-query";

import { openRolePreview, useListPermissions } from "@/shared/lib/api/generated/core-api";

export type PreviewedRole = "TRADER" | "INSTRUCTOR" | "ANALYST";

/**
 * L'aperçu d'un rôle (EXT-127) : ses permissions, lues par une ouverture que le serveur inscrit au
 * journal d'audit. Chaque ouverture de la page relit (aucun cache gardé) : chaque regard est tracé.
 * Le catalogue donne la description de chaque permission, en français simple.
 */
export function useRolePreview(role: PreviewedRole) {
  const preview = useQuery({
    queryKey: ["role-preview", role],
    queryFn: () => openRolePreview(role),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const catalogue = useListPermissions({ query: { staleTime: Infinity } });
  return {
    role: preview.data?.status === 200 ? preview.data.data : null,
    error: preview.error,
    retry: () => void preview.refetch(),
    descriptions:
      catalogue.data?.status === 200
        ? new Map(
            catalogue.data.data.map((permission) => [permission.code, permission.description]),
          )
        : new Map<string, string>(),
  };
}

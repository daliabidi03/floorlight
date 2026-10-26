import { useGetPlatformInfo } from "@/shared/lib/api/generated/core-api";
import { ApiError } from "@/shared/lib/api/http-client";

export interface PlatformInfoView {
  name: string;
  version: string;
  environment: string;
}

/** Nom, version et environnement de la plateforme, lus dans core-api. */
export function usePlatformInfo() {
  const query = useGetPlatformInfo();
  return {
    info: query.data?.data ?? null,
    isLoading: query.isPending,
    hasError: query.isError,
    correlationId: query.error instanceof ApiError ? query.error.correlationId : null,
    retry: () => {
      void query.refetch();
    },
  };
}

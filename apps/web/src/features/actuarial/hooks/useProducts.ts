import { useQueryClient } from "@tanstack/react-query";

import {
  getListInsuranceProductsQueryKey,
  type ProductRequest,
  useCreateInsuranceProduct,
  useGetInsuranceDataset,
  useListInsuranceProducts,
  useSetInsuranceProductStatus,
  useUpdateInsuranceProduct,
} from "@/shared/lib/api/generated/risk-lab";
import { toProblem } from "@/shared/lib/api/problem";

/** Mes produits d'assurance, les archivés en dernier (ACT-00). */
export function useProducts() {
  const query = useListInsuranceProducts();
  return {
    products: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Créer, modifier, archiver ; la liste se relit ensuite. */
export function useProductChanges(onSaved: () => void) {
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: getListInsuranceProductsQueryKey() });
  const finish = async () => {
    await refresh();
    onSaved();
  };
  const create = useCreateInsuranceProduct({ mutation: { onSuccess: finish } });
  const update = useUpdateInsuranceProduct({ mutation: { onSuccess: finish } });
  const status = useSetInsuranceProductStatus({ mutation: { onSuccess: refresh } });
  const error = create.error ?? update.error ?? status.error;
  return {
    save: (data: ProductRequest, productId: string | null) => {
      if (productId === null) {
        create.mutate({ data });
      } else {
        update.mutate({ productId, data });
      }
    },
    isSaving: create.isPending || update.isPending,
    setArchived: (productId: string, isArchived: boolean) => {
      status.mutate({ productId, data: { isArchived } });
    },
    pendingStatusId: status.isPending ? status.variables.productId : null,
    problem: error === null ? null : toProblem(error),
  };
}

/** Les contrats de référence : d'où ils viennent et ce qu'ils contiennent. */
export function useInsuranceDataset() {
  const query = useGetInsuranceDataset();
  return {
    dataset: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

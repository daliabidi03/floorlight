import { keepPreviousData, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import {
  AssetClass,
  type ExportManagedInstrumentsParams,
  getExportManagedInstrumentsUrl,
  getGetModelParametersQueryKey,
  getListInstrumentsQueryKey,
  InstrumentSort,
  InstrumentStatusFilter,
  type PageManagedInstrumentsParams,
  useChangeInstrumentStatus,
  useCreateInstrument,
  useGetInstrumentChoices,
  useGetManagedInstrument,
  usePageManagedInstruments,
  useUpdateInstrument,
} from "@/shared/lib/api/generated/market-engine";
import type { TableSort, TableView } from "@/shared/lib/table-state";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";

export const INSTRUMENTS_PAGE_SIZE = 50;
/** Le texte cherché part au serveur 250 ms après la dernière touche. */
const TEXT_DELAY_MS = 250;
const MARKET_CODE = /^[A-Z][A-Z_]{1,29}$/;

export interface InstrumentFilters {
  query: string;
  assetClass: AssetClass | "";
  marketCode: string;
  status: InstrumentStatusFilter;
}

export const NO_INSTRUMENT_FILTERS: InstrumentFilters = {
  query: "",
  assetClass: "",
  marketCode: "",
  status: InstrumentStatusFilter.ACTIVE,
};

export const INSTRUMENT_FILTERS_SCHEMA: z.ZodType<InstrumentFilters> = z.object({
  query: z.string().max(50),
  assetClass: z.enum([...Object.values(AssetClass), ""]),
  marketCode: z.union([z.string().regex(MARKET_CODE), z.literal("")]),
  status: z.enum(Object.values(InstrumentStatusFilter)),
});

export const INSTRUMENT_COLUMNS = [
  "instrument",
  "market",
  "terms",
  "price",
  "provider",
  "status",
  "updatedAt",
];

/** Les instruments actifs, par symbole ; la date de modification se choisit. */
export const DEFAULT_INSTRUMENTS_VIEW: TableView<InstrumentFilters> = {
  filters: NO_INSTRUMENT_FILTERS,
  sort: { key: InstrumentSort.SYMBOL, direction: "ASC" },
  columns: INSTRUMENT_COLUMNS.filter((column) => column !== "updatedAt"),
};

function isInstrumentSort(key: string): key is InstrumentSort {
  return (Object.values(InstrumentSort) as string[]).includes(key);
}

function exportParamsOf(
  filters: InstrumentFilters,
  sort: TableSort,
): ExportManagedInstrumentsParams {
  return {
    ...(filters.query.trim() === "" ? {} : { query: filters.query.trim() }),
    ...(filters.assetClass === "" ? {} : { assetClass: filters.assetClass }),
    ...(filters.marketCode === "" ? {} : { marketCode: filters.marketCode }),
    status: filters.status,
    ...(isInstrumentSort(sort.key) ? { sort: sort.key } : {}),
    direction: sort.direction,
  };
}

/** Instruments (ADM-02), archivés compris si demandés : filtrés, triés et paginés par le serveur. */
export function useManagedInstruments(filters: InstrumentFilters, sort: TableSort, page: number) {
  const query = useDebouncedValue(filters.query, TEXT_DELAY_MS);
  const exportParams = exportParamsOf({ ...filters, query }, sort);
  const params: PageManagedInstrumentsParams = {
    ...exportParams,
    page,
    size: INSTRUMENTS_PAGE_SIZE,
  };
  const result = usePageManagedInstruments(params, {
    query: { placeholderData: keepPreviousData },
  });
  const data = result.data?.status === 200 ? result.data.data : null;
  const totalCount = data?.totalCount ?? 0;
  return {
    instruments: data?.items ?? [],
    totalCount,
    pageCount: Math.max(1, Math.ceil(totalCount / INSTRUMENTS_PAGE_SIZE)),
    isLoading: result.isPending,
    isRefreshing: result.isPlaceholderData,
    error: result.error,
    retry: () => void result.refetch(),
    exportUrl: getExportManagedInstrumentsUrl(exportParams),
  };
}

/** Places de chaque classe d'actifs et devises des paires : ce que l'on choisit à la création. */
export function useInstrumentChoices() {
  const result = useGetInstrumentChoices({ query: { staleTime: Infinity } });
  return result.data?.status === 200 ? result.data.data : null;
}

/** Un instrument relu au serveur : le détail suit les changements faits depuis le panneau. */
export function useManagedInstrument(symbol: string | null) {
  const result = useGetManagedInstrument(symbol ?? "", { query: { enabled: symbol !== null } });
  return result.data?.status === 200 ? result.data.data : null;
}

/**
 * Après une action, la liste et le détail sont relus, ainsi que le catalogue (écran Marchés,
 * bandeau, recherche) et les paramètres des modèles : un instrument ajouté ou archivé y change.
 */
function useRefreshInstruments() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({
        predicate: (query) =>
          String(query.queryKey[0]).startsWith("/api/v1/market/admin/instruments"),
      }),
      queryClient.invalidateQueries({ queryKey: getListInstrumentsQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getGetModelParametersQueryKey() }),
    ]);
}

export function useAddInstrument() {
  const refresh = useRefreshInstruments();
  return useCreateInstrument({ mutation: { onSuccess: refresh } });
}

export function useEditInstrument() {
  const refresh = useRefreshInstruments();
  return useUpdateInstrument({ mutation: { onSuccess: refresh } });
}

export function useChangeInstrumentActivity() {
  const refresh = useRefreshInstruments();
  return useChangeInstrumentStatus({ mutation: { onSuccess: refresh } });
}

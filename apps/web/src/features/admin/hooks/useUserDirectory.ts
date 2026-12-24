import { keepPreviousData } from "@tanstack/react-query";
import { z } from "zod";

import {
  type AccountResponse,
  type ExportUsersParams,
  getExportUsersUrl,
  SearchUsersAccountType,
  type SearchUsersParams,
  SearchUsersRole,
  SearchUsersSort,
  SearchUsersStatus,
  useGetUser,
  useSearchUsers,
} from "@/shared/lib/api/generated/core-api";
import type { TableSort, TableView } from "@/shared/lib/table-state";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";

export const USERS_PAGE_SIZE = 20;
/** Le texte cherché part au serveur 250 ms après la dernière touche. */
const TEXT_DELAY_MS = 250;

export interface UserFilters {
  query: string;
  accountType: SearchUsersAccountType | "";
  role: SearchUsersRole | "";
  status: SearchUsersStatus | "";
}

export const NO_USER_FILTERS: UserFilters = { query: "", accountType: "", role: "", status: "" };

/** Vue enregistrée de l'écran : chaque filtre doit être une valeur connue (ADR-022 D11). */
export const USER_FILTERS_SCHEMA: z.ZodType<UserFilters> = z.object({
  query: z.string().max(100),
  accountType: z.enum([...Object.values(SearchUsersAccountType), ""]),
  role: z.enum([...Object.values(SearchUsersRole), ""]),
  status: z.enum([...Object.values(SearchUsersStatus), ""]),
});

export const USER_COLUMNS = [
  "displayName",
  "accountType",
  "roles",
  "status",
  "totp",
  "lastLoginAt",
  "createdAt",
];

/** Les comptes les plus récents d'abord, toutes les colonnes sauf le type et la date de création. */
export const DEFAULT_USERS_VIEW: TableView<UserFilters> = {
  filters: NO_USER_FILTERS,
  sort: { key: SearchUsersSort.CREATED, direction: "DESC" },
  columns: USER_COLUMNS.filter((column) => column !== "createdAt" && column !== "accountType"),
};

function isUserSort(key: string): key is SearchUsersSort {
  return (Object.values(SearchUsersSort) as string[]).includes(key);
}

function exportParamsOf(filters: UserFilters, sort: TableSort): ExportUsersParams {
  return {
    ...(filters.query.trim() === "" ? {} : { query: filters.query.trim() }),
    ...(filters.accountType === "" ? {} : { accountType: filters.accountType }),
    ...(filters.role === "" ? {} : { role: filters.role }),
    ...(filters.status === "" ? {} : { status: filters.status }),
    ...(isUserSort(sort.key) ? { sort: sort.key, direction: sort.direction } : {}),
  };
}

/** Comptes filtrés, triés et paginés par le serveur (ADM-01, ADR-022 D11). */
export function useUserDirectory(filters: UserFilters, sort: TableSort, page: number) {
  const query = useDebouncedValue(filters.query, TEXT_DELAY_MS);
  const params: SearchUsersParams = {
    ...exportParamsOf({ ...filters, query }, sort),
    page,
    size: USERS_PAGE_SIZE,
  };
  const result = useSearchUsers(params, { query: { placeholderData: keepPreviousData } });
  const data = result.data?.status === 200 ? result.data.data : null;
  const users: AccountResponse[] = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;
  return {
    users,
    totalCount,
    pageCount: Math.max(1, Math.ceil(totalCount / USERS_PAGE_SIZE)),
    isLoading: result.isPending,
    isRefreshing: result.isPlaceholderData,
    error: result.error,
    retry: () => void result.refetch(),
    /** L'export CSV de la même liste : tous les comptes filtrés, dans le même ordre. */
    exportUrl: getExportUsersUrl(exportParamsOf({ ...filters, query }, sort)),
  };
}

/** Un compte relu au serveur : le détail suit les changements faits depuis le panneau. */
export function useUserAccount(userId: string | null) {
  const result = useGetUser(userId ?? "", { query: { enabled: userId !== null } });
  return {
    user: result.data?.status === 200 ? result.data.data : null,
    isLoading: userId !== null && result.isPending,
    error: result.error,
  };
}

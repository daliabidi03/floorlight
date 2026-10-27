import { keepPreviousData } from "@tanstack/react-query";
import { useState } from "react";

import {
  type AccountResponse,
  type SearchUsersAccountType,
  type SearchUsersParams,
  type SearchUsersRole,
  type SearchUsersStatus,
  useSearchUsers,
} from "@/shared/lib/api/generated/core-api";

export const USERS_PAGE_SIZE = 20;

export interface UserFilters {
  query: string;
  accountType: SearchUsersAccountType | "";
  role: SearchUsersRole | "";
  status: SearchUsersStatus | "";
}

export const NO_USER_FILTERS: UserFilters = { query: "", accountType: "", role: "", status: "" };

function toParams(filters: UserFilters, page: number): SearchUsersParams {
  return {
    page,
    size: USERS_PAGE_SIZE,
    ...(filters.query.trim() === "" ? {} : { query: filters.query.trim() }),
    ...(filters.accountType === "" ? {} : { accountType: filters.accountType }),
    ...(filters.role === "" ? {} : { role: filters.role }),
    ...(filters.status === "" ? {} : { status: filters.status }),
  };
}

/** Liste paginée des comptes (ADM-01), filtrée côté serveur ; changer un filtre revient à la page 1. */
export function useUserDirectory() {
  const [filters, setFiltersState] = useState<UserFilters>(NO_USER_FILTERS);
  const [page, setPage] = useState(0);
  const result = useSearchUsers(toParams(filters, page), {
    query: { placeholderData: keepPreviousData },
  });
  const data = result.data?.status === 200 ? result.data.data : null;
  const users: AccountResponse[] = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;
  return {
    filters,
    setFilters: (next: UserFilters) => {
      setFiltersState(next);
      setPage(0);
    },
    page,
    pageCount: Math.max(1, Math.ceil(totalCount / USERS_PAGE_SIZE)),
    setPage,
    users,
    totalCount,
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}

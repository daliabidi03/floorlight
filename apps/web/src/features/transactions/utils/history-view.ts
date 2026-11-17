import type {
  ListExecutionsOrderType,
  ListExecutionsParams,
  ListExecutionsSide,
  ListExecutionsSort,
} from "@/shared/lib/api/generated/core-api";

export const HISTORY_PAGE_SIZE = 25;
const SIDES: ListExecutionsSide[] = ["BUY", "SELL"];
const ORDER_TYPES: ListExecutionsOrderType[] = ["MARKET", "LIMIT", "STOP", "STOP_LIMIT"];
const SORTS: ListExecutionsSort[] = ["EXECUTED_AT", "SYMBOL", "QUANTITY", "PRICE", "NOTIONAL"];

export interface HistoryFilters {
  portfolioId: string;
  /** Dates AAAA-MM-JJ (champ date du navigateur), dans le fuseau de l'appareil, comme l'affichage. */
  from: string;
  to: string;
  symbol: string;
  side: ListExecutionsSide | "";
  orderType: ListExecutionsOrderType | "";
}

export interface HistoryView {
  filters: HistoryFilters;
  sort: ListExecutionsSort;
  isAscending: boolean;
  page: number;
}

export const NO_FILTERS: HistoryFilters = {
  portfolioId: "",
  from: "",
  to: "",
  symbol: "",
  side: "",
  orderType: "",
};

function oneOf<Value extends string>(value: string | null, allowed: Value[]): Value | "" {
  return allowed.find((candidate) => candidate === value) ?? "";
}

/** La vue décrite par l'adresse : filtres, tri et page restent quand on recharge ou partage le lien. */
export function viewFromSearch(search: URLSearchParams): HistoryView {
  const page = Number(search.get("page") ?? "0");
  return {
    filters: {
      portfolioId: search.get("portfolio") ?? "",
      from: search.get("from") ?? "",
      to: search.get("to") ?? "",
      symbol: search.get("symbol") ?? "",
      side: oneOf(search.get("side"), SIDES),
      orderType: oneOf(search.get("type"), ORDER_TYPES),
    },
    sort: oneOf(search.get("sort"), SORTS) || "EXECUTED_AT",
    isAscending: search.get("order") === "asc",
    page: Number.isInteger(page) && page > 0 ? page : 0,
  };
}

/** L'adresse d'une vue ; les valeurs par défaut n'y figurent pas. */
export function searchFromView(view: HistoryView): URLSearchParams {
  const entries: [string, string][] = [
    ["portfolio", view.filters.portfolioId],
    ["from", view.filters.from],
    ["to", view.filters.to],
    ["symbol", view.filters.symbol],
    ["side", view.filters.side],
    ["type", view.filters.orderType],
    ["sort", view.sort === "EXECUTED_AT" ? "" : view.sort],
    ["order", view.isAscending ? "asc" : ""],
    ["page", view.page === 0 ? "" : String(view.page)],
  ];
  return new URLSearchParams(entries.filter(([, value]) => value !== ""));
}

/** Minuit du jour donné, dans le fuseau de l'appareil ; le lendemain si {@code isEndOfDay}. */
function localMidnight(day: string, isEndOfDay: boolean): string {
  const date = new Date(`${day}T00:00:00`);
  if (isEndOfDay) {
    date.setDate(date.getDate() + 1);
  }
  return date.toISOString();
}

/** Ce que l'on demande au serveur ; « jusqu'au 28/10 » inclut toute la journée du 28/10. */
export function toQueryParams(view: HistoryView, page: number, size: number): ListExecutionsParams {
  return { page, size, ...toFilterParams(view) };
}

/** Les filtres et le tri, sans la page : ce que reprend l'export (EXT-147). */
export function toFilterParams(view: HistoryView): Omit<ListExecutionsParams, "page" | "size"> {
  const { filters } = view;
  return {
    sort: view.sort,
    isAscending: view.isAscending,
    ...(filters.portfolioId === "" ? {} : { portfolioId: filters.portfolioId }),
    ...(filters.from === "" ? {} : { from: localMidnight(filters.from, false) }),
    ...(filters.to === "" ? {} : { to: localMidnight(filters.to, true) }),
    ...(filters.symbol.trim() === "" ? {} : { symbol: filters.symbol.trim().toUpperCase() }),
    ...(filters.side === "" ? {} : { side: filters.side }),
    ...(filters.orderType === "" ? {} : { orderType: filters.orderType }),
  };
}

export function hasFilters(filters: HistoryFilters): boolean {
  return Object.values(filters).some((value) => value !== "");
}

/** La date de début doit précéder la date de fin (les deux sont incluses). */
export function periodProblem(filters: HistoryFilters): string | null {
  if (filters.from !== "" && filters.to !== "" && filters.from > filters.to) {
    return "La date de début doit précéder la date de fin.";
  }
  return null;
}

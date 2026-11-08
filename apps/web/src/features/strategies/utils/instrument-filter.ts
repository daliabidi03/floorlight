import type { AssetClass, HistoryRangeResponse } from "@/shared/lib/api/generated/market-engine";

/** Les filtres du choix d'instrument (EXT-33) ; « » veut dire tous. */
export interface InstrumentFilters {
  assetClass: AssetClass | "";
  marketCode: string;
  currency: string;
}

export const NO_INSTRUMENT_FILTERS: InstrumentFilters = {
  assetClass: "",
  marketCode: "",
  currency: "",
};

/** Séances qu'un backtest demande au moins : celles du serveur (MIN_TRADING_DAYS). */
export const BACKTEST_MIN_SESSIONS = 20;
/**
 * Séances qu'un entraînement de l'agent demande : 50 de mise en route des indicateurs, une année
 * d'apprentissage et une année qu'il ne voit jamais (ai-service, WARM_UP + MIN_TRAIN_SESSIONS +
 * TEST_SESSIONS).
 */
export const AGENT_MIN_SESSIONS = 50 + 252 + 252;

/** Sans texte cherché, une liste parcourue s'arrête là : la recherche affine ensuite. */
export const BROWSE_LIMIT = 50;

interface FilterableInstrument {
  symbol: string;
  name: string;
  assetClass: AssetClass;
  marketCode: string;
  currency: string;
}

export function filterInstruments<Instrument extends FilterableInstrument>(
  instruments: Instrument[],
  filters: InstrumentFilters,
): Instrument[] {
  return instruments.filter(
    (instrument) =>
      (filters.assetClass === "" || instrument.assetClass === filters.assetClass) &&
      (filters.marketCode === "" || instrument.marketCode === filters.marketCode) &&
      (filters.currency === "" || instrument.currency === filters.currency),
  );
}

export function hasFilter(filters: InstrumentFilters): boolean {
  return Object.values(filters).some((value) => value !== "");
}

/** Sans texte : les instruments filtrés par ordre alphabétique, pour les parcourir. */
export function browse<Instrument extends FilterableInstrument>(
  instruments: Instrument[],
): Instrument[] {
  return [...instruments]
    .sort((first, second) => first.name.localeCompare(second.name, "fr"))
    .slice(0, BROWSE_LIMIT);
}

/**
 * Un historique trop court pour le calcul, dit avant son lancement (EXT-33), ou null : « KO n'a
 * que 120 séances d'historique ; il en faut 554 pour entraîner l'agent. »
 */
export function historyShortfall(
  range: Pick<HistoryRangeResponse, "symbol" | "sessions">,
  minSessions: number,
  purpose: string,
): string | null {
  if (range.sessions >= minSessions) {
    return null;
  }
  return `${range.symbol} n'a que ${String(range.sessions)} séances d'historique ; il en faut ${String(minSessions)} pour ${purpose}. Choisissez un autre instrument.`;
}

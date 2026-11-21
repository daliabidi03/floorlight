import type { QuoteResponse } from "@/shared/lib/api/generated/core-api";
import type {
  AdminInstrumentDetailResponse,
  DataRefreshResponse,
  InstrumentHistoryResponse,
  AdminDataSourceResponse,
  AdminInstrumentResponse,
  BondFundamentalsResponse,
  CandleResponse,
  CandlesResponse,
  CommodityFundamentalsResponse,
  DataSourceResponse,
  EconomicCalendarResponse,
  EngineSettingsResponse,
  EngineSettingsUpdate,
  EquityFundamentalsResponse,
  EquityProfile,
  ExecutionModelResponse,
  ExecutionParametersResponse,
  ExecutionParametersUpdate,
  FundamentalsResponse,
  IndicatorResponse,
  IndicatorsResponse,
  CatalogueFacetsResponse,
  DayMove,
  FacetCountResponse,
  PriceNature,
  InstrumentDetail,
  InstrumentPageResponse,
  InstrumentSummary,
  AdminInstrumentPageResponse,
  InstrumentChoicesResponse,
  MacroFigureResponse,
  MacroIndicatorKind,
  MacroIndicatorResponse,
  MacroIndicatorsResponse,
  MarketResponse,
  MarketStatusResponse,
  ModelParametersResponse,
  ParameterValue,
  NewsArticleResponse,
  NewsFeedResponse,
  NewsFeedsResponse,
  NewsFiltersResponse,
  NewsResponse,
  ParametersUpdate,
  PublicPlacesResponse,
  Timeframe,
  Zone,
  SearchHitResponse,
} from "@/shared/lib/api/generated/market-engine";

import { filterInstruments } from "@/features/markets/utils/search";
import { normalizeForSearch } from "@/shared/lib/search-text";

import { type FakeHandler, sentJson } from "./fake-api";
import { fakeOrderBook } from "./fake-trading";
import { jsonResponse } from "./render";
import {
  fakeInstrumentSentiment,
  fakeMarketSentiment,
  fakeMarketSignals,
  fakeSentimentThemes,
} from "./fake-ai";

/**
 * Réponses du moteur de marché pour les tests de l'interface (le serveur n'est pas démarré) :
 * un extrait du vrai catalogue, à l'instant du mardi 27/10/2026 14:00 UTC.
 */
export function fakeMarket(overrides: Partial<MarketResponse> = {}): MarketResponse {
  return {
    code: "NYSE",
    name: "New York Stock Exchange",
    timezone: "America/New_York",
    sessionState: "OPEN",
    nextChangeAt: "2026-10-27T20:00:00Z",
    nextSessionState: "CLOSED",
    sessions: [{ opens: "MON 09:30", closes: "MON 16:00", preOpenMinutes: 180 }],
    upcomingCalendarDays: [
      { day: "2026-11-26", isClosed: true, closesAt: null },
      { day: "2026-11-27", isClosed: false, closesAt: "2026-11-27T18:00:00Z" },
    ],
    calendarSource: "exchange_calendars 4.13.2 (licence Apache-2.0), calendrier XNYS",
    calendarUntil: "2027-12-31",
    scheduleNote: null,
    city: "New York",
    latitude: 40.7519,
    longitude: -73.982,
    referenceSymbol: "SPX",
    ...overrides,
  };
}

export const FAKE_MARKETS: MarketResponse[] = [
  fakeMarket(),
  fakeMarket({
    code: "EURONEXT_PARIS",
    name: "Euronext Paris",
    timezone: "Europe/Paris",
    sessionState: "CLOSED",
    nextChangeAt: "2026-10-28T06:15:00Z",
    nextSessionState: "PRE_OPEN",
    city: "Paris",
    latitude: 48.8686,
    longitude: 2.3314,
    referenceSymbol: "AIR",
  }),
  fakeMarket({
    code: "FOREX",
    name: "Marché des changes (Forex, de gré à gré)",
    nextChangeAt: "2026-10-30T21:00:00Z",
    sessions: [{ opens: "SUN 17:00", closes: "FRI 17:00", preOpenMinutes: 0 }],
    upcomingCalendarDays: [],
    calendarSource: null,
    calendarUntil: null,
    city: null,
    latitude: null,
    longitude: null,
    referenceSymbol: "EURUSD",
  }),
];

export const FAKE_INSTRUMENTS: InstrumentSummary[] = [
  {
    symbol: "KO",
    name: "Coca-Cola",
    assetClass: "EQUITY",
    marketCode: "NYSE",
    currency: "USD",
    tickSize: "0.01",
    lotSize: "1",
    isTradable: true,
    quoteProvider: "YAHOO_FINANCE",
    quoteDelayMinutes: null,
    sector: "CONSUMER_STAPLES",
    sectorLabel: "Consommation de base",
    isFeatured: true,
  },
  {
    symbol: "AIR",
    name: "Airbus",
    assetClass: "EQUITY",
    marketCode: "EURONEXT_PARIS",
    currency: "EUR",
    tickSize: "0.01",
    lotSize: "1",
    isTradable: true,
    quoteProvider: "YAHOO_FINANCE",
    quoteDelayMinutes: 15,
    sector: "INDUSTRIALS",
    sectorLabel: "Industrie",
    isFeatured: true,
  },
  {
    symbol: "EURUSD",
    name: "Euro / Dollar américain",
    assetClass: "FOREX",
    marketCode: "FOREX",
    currency: "USD",
    tickSize: "0.00001",
    lotSize: "1",
    isTradable: true,
    quoteProvider: "YAHOO_FINANCE",
    quoteDelayMinutes: 0,
    sector: null,
    sectorLabel: null,
    isFeatured: true,
  },
];

export const FAKE_INSTRUMENT_HISTORY: InstrumentHistoryResponse = {
  sourceCode: "YAHOO_FINANCE",
  sourceName: "Yahoo Finance",
  sourceUrl: "https://finance.yahoo.com",
  isSynthetic: false,
  firstDay: "2021-10-27",
  lastDay: "2026-10-26",
  sessions: 1258,
  updatedAt: "2026-10-27T23:10:00Z",
  officialPage: {
    kind: "HISTORY",
    label: "NYSE : données historiques",
    url: "https://www.nyse.com/market-data/historical",
    outcome: "REACHABLE",
    checkedAt: "2026-10-29T19:11:40Z",
  },
};

/** Profil d'une action (ADR-016) : secteur commun, activité, identifiants, indices. */
export function fakeEquityProfile(overrides: Partial<EquityProfile> = {}): EquityProfile {
  return {
    sector: "CONSUMER_STAPLES",
    sectorLabel: "Consommation de base",
    sectorSource: "GICS : Consumer Staples",
    activity: null,
    isin: null,
    lei: null,
    indexLists: [],
    ...overrides,
  };
}

export function fakeInstrumentDetail(overrides: Partial<InstrumentDetail> = {}): InstrumentDetail {
  return {
    symbol: "EURUSD",
    name: "Euro / Dollar américain",
    assetClass: "FOREX",
    marketCode: "FOREX",
    currency: "USD",
    tickSize: "0.00001",
    lotSize: "1",
    isTradable: true,
    quoteProvider: "YAHOO_FINANCE",
    quoteDelayMinutes: 0,
    sector: null,
    sectorLabel: null,
    isFeatured: true,
    description: "Paire de devises : prix d'1 EUR exprimé en USD.",
    market: FAKE_MARKETS[2] ?? fakeMarket(),
    referencePrice: {
      value: "1.113",
      asOf: "2026-10-27",
      source: "Yahoo Finance, dernier cours du 27/10/2026",
    },
    equity: null,
    bond: null,
    currencyPair: { baseCurrency: "EUR", quoteCurrency: "USD" },
    commodity: null,
    officialLinks: [
      {
        kind: "CENTRAL_BANK",
        label: "Banque centrale européenne",
        url: "https://www.ecb.europa.eu/",
        outcome: "REACHABLE",
        checkedAt: "2026-10-29T19:11:40Z",
      },
      {
        kind: "CENTRAL_BANK",
        label: "Réserve fédérale (États-Unis)",
        url: "https://www.federalreserve.gov/",
        outcome: "BOT_PROTECTED",
        checkedAt: "2026-10-29T19:11:40Z",
      },
    ],
    linkNote: null,
    history: FAKE_INSTRUMENT_HISTORY,
    ...overrides,
  };
}

function facetCounts(
  instruments: InstrumentSummary[],
  key: (instrument: InstrumentSummary) => string | null,
): FacetCountResponse[] {
  const counts = new Map<string, number>();
  for (const value of instruments.map(key)) {
    if (value !== null) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  return [...counts]
    .map(([value, count]) => ({ value, count }))
    .sort((first, second) => second.count - first.count || first.value.localeCompare(second.value));
}

/** Sens du jour des instruments de démonstration : KO monte, AIR baisse, EURUSD n'a pas bougé. */
export const FAKE_DAY_MOVES: Record<string, DayMove> = { KO: "UP", AIR: "DOWN" };

/** Nature de la valeur, comme en Réel différé : selon le fournisseur de l'instrument (EXT-60). */
export function fakePriceNature(instrument: InstrumentSummary): PriceNature {
  switch (instrument.quoteProvider) {
    case "BCT":
      return "OFFICIAL";
    case "OFFICIAL_CURVE":
      return "COMPUTED";
    case "YAHOO_FINANCE":
      return "DELAYED";
    case null:
      return "SIMULATED";
  }
}

type CatalogueCriterion = (instrument: InstrumentSummary, params: URLSearchParams) => boolean;

function isWanted(value: string | null, wanted: string | null): boolean {
  return wanted === null || value === wanted;
}

/** Les filtres du serveur (ADR-022 D10) ; ici, tout instrument négociable l'est maintenant. */
const CATALOGUE_CRITERIA: Record<string, CatalogueCriterion> = {
  assetClass: (instrument, params) => isWanted(instrument.assetClass, params.get("assetClass")),
  marketCode: (instrument, params) => isWanted(instrument.marketCode, params.get("marketCode")),
  sector: (instrument, params) => isWanted(instrument.sector, params.get("sector")),
  currency: (instrument, params) => isWanted(instrument.currency, params.get("currency")),
  isTradableNow: (instrument, params) =>
    params.get("isTradableNow") !== "true" || instrument.isTradable,
  dayMove: (instrument, params) =>
    isWanted(FAKE_DAY_MOVES[instrument.symbol] ?? null, params.get("dayMove")),
  priceNature: (instrument, params) =>
    isWanted(fakePriceNature(instrument), params.get("priceNature")),
};

function passes(instrument: InstrumentSummary, params: URLSearchParams, ignoring?: string) {
  return Object.entries(CATALOGUE_CRITERIA).every(
    ([name, criterion]) => name === ignoring || criterion(instrument, params),
  );
}

/** Chaque option comptée avec les autres filtres choisis, comme le serveur. */
function facetsOf(found: InstrumentSummary[], params: URLSearchParams): CatalogueFacetsResponse {
  const others = (ignoring: string) =>
    found.filter((instrument) => passes(instrument, params, ignoring));
  return {
    assetClasses: facetCounts(others("assetClass"), (instrument) => instrument.assetClass),
    markets: facetCounts(others("marketCode"), (instrument) => instrument.marketCode),
    sectors: facetCounts(others("sector"), (instrument) => instrument.sector),
    currencies: facetCounts(others("currency"), (instrument) => instrument.currency),
    tradableNow: others("isTradableNow").filter((instrument) => instrument.isTradable).length,
    dayMoves: facetCounts(
      others("dayMove"),
      (instrument) => FAKE_DAY_MOVES[instrument.symbol] ?? null,
    ),
    priceNatures: facetCounts(others("priceNature"), fakePriceNature),
  };
}

/**
 * Une page du catalogue, filtrée comme le fait le serveur (ADR-016 D9, ADR-022 D10) : filtres
 * combinés, texte dans le symbole ou le nom, comptes des options avec les autres filtres choisis.
 */
export function fakeInstrumentPage(
  instruments: InstrumentSummary[],
  params: URLSearchParams,
): InstrumentPageResponse {
  const page = Number(params.get("page") ?? "0");
  const size = Number(params.get("size") ?? "50");
  const found = filterInstruments(instruments, params.get("query") ?? "");
  const accepted = found.filter((instrument) => passes(instrument, params));
  return {
    items: accepted.slice(page * size, (page + 1) * size),
    page,
    size,
    totalCount: accepted.length,
    facets: facetsOf(found, params),
    // Part réelle du catalogue entier, qu'aucun filtre ne change
    realShare:
      instruments.filter((instrument) => fakePriceNature(instrument) !== "SIMULATED").length /
      Math.max(instruments.length, 1),
  };
}

/** Le catalogue, entier (recherche Ctrl+K, bandeau) et par pages (écran Marchés). */
export function catalogueHandlers(
  instruments: InstrumentSummary[] = FAKE_INSTRUMENTS,
): Record<string, FakeHandler> {
  return {
    "GET /api/v1/market/instruments": (_init, url) =>
      jsonResponse(
        200,
        url.searchParams.get("featuredOnly") === "true"
          ? instruments.filter((instrument) => instrument.isFeatured)
          : instruments,
      ),
    "GET /api/v1/market/instruments/page": (_init, url) =>
      jsonResponse(200, fakeInstrumentPage(instruments, url.searchParams)),
    "GET /api/v1/market/public/instruments/search": (_init, url) =>
      jsonResponse(200, fakeSearchHits(instruments, url.searchParams.get("q") ?? "")),
  };
}

/** Le moteur classe les résultats (ADR-022 D5) ; ici, un symbole ou un nom qui contient le texte. */
export function fakeSearchHits(
  instruments: InstrumentSummary[],
  query: string,
): SearchHitResponse[] {
  const needle = query.trim().toLowerCase();
  return instruments
    .filter(
      (instrument) =>
        needle !== "" &&
        (instrument.symbol.toLowerCase().includes(needle) ||
          instrument.name.toLowerCase().includes(needle)),
    )
    .map((instrument) => ({
      symbol: instrument.symbol,
      name: instrument.name,
      assetClass: instrument.assetClass,
      marketCode: instrument.marketCode,
      currency: instrument.currency,
      isin: null,
      matched: instrument.symbol.toLowerCase().startsWith(needle) ? "SYMBOL" : "NAME",
    }));
}

/** Le moteur de marché répond : places, catalogue et fiches. */
export function marketHandlers(
  details: InstrumentDetail[] = [fakeInstrumentDetail()],
): Record<string, FakeHandler> {
  const handlers: Record<string, FakeHandler> = {
    "GET /api/v1/market/markets": () => jsonResponse(200, FAKE_MARKETS),
    "GET /api/v1/ai/sentiment/themes": () => jsonResponse(200, fakeSentimentThemes()),
    "GET /api/v1/ai/sentiment/market": () => jsonResponse(200, fakeMarketSentiment()),
    ...catalogueHandlers(),
    // Veille des marchés (EXT-226) : aucune liste de suivi, sauf si un test en fournit une
    "GET /api/v1/me/watchlist": () => jsonResponse(200, { items: [], limit: 20 }),
    "GET /api/v1/market/macro-indicators": () => jsonResponse(200, FAKE_MACRO_RESPONSE),
    "GET /api/v1/market/economic-calendar": () => jsonResponse(200, FAKE_ECONOMIC_CALENDAR),
    "GET /api/v1/market/news": (_init, url) => jsonResponse(200, fakeNews(url.searchParams)),
    "GET /api/v1/market/news/filters": () => jsonResponse(200, FAKE_NEWS_FILTERS),
    "GET /api/v1/market/public/places": () => jsonResponse(200, fakePublicPlaces()),
    // Deux des trois places de fakePublicPlaces sont ouvertes ; un indice ne compte jamais
    "GET /api/v1/market/session-summary": () =>
      jsonResponse(200, {
        openPlaces: 2,
        totalPlaces: 3,
        tradableNow: 4,
        tradableTotal: 5,
        isScheduleEnforced: true,
      }),
  };
  for (const detail of details) {
    // Le graphique est aussi dans l'Aperçu (EXT-230) : sans bougies, sauf si un test en fournit
    Object.assign(handlers, candleHandlers(detail.symbol, {}));
    handlers[`GET /api/v1/market/instruments/${detail.symbol}`] = () => jsonResponse(200, detail);
    handlers[`GET /api/v1/market/instruments/${detail.symbol}/fundamentals`] = () =>
      jsonResponse(200, fakeFundamentals(detail));
    // Fiche actif : aucun modèle de tendance entraîné, sauf si un test en fournit un (IA-PRD-01)
    handlers[`GET /api/v1/ai/predictions/${detail.symbol}`] = () =>
      jsonResponse(200, { symbol: detail.symbol, prediction: null });
    handlers[`GET /api/v1/ai/market-signals/${detail.symbol}`] = () =>
      jsonResponse(200, fakeMarketSignals({ symbol: detail.symbol }));
    // Aucune note tant qu'un test n'en fournit pas une (IA-PRD-04)
    handlers[`GET /api/v1/ai/asset-scores/${detail.symbol}`] = () =>
      jsonResponse(200, { symbol: detail.symbol, score: null });
    handlers[`GET /api/v1/ai/sentiment/instruments/${detail.symbol}`] = () =>
      jsonResponse(200, fakeInstrumentSentiment({ symbol: detail.symbol }));
    // Trader : le carnet simulé de l'exemple de docs/formules.md (EXT-75)
    handlers[`GET /api/v1/market/instruments/${detail.symbol}/order-book`] = () =>
      jsonResponse(200, fakeOrderBook({ symbol: detail.symbol, currency: detail.currency }));
  }
  return handlers;
}

/** Places de la carte (EXT-11), à l'instant du mardi 27/10/2026 14:00 UTC : New York ouvert, Paris fermé. */
export function fakePublicPlaces(
  overrides: Partial<PublicPlacesResponse> = {},
): PublicPlacesResponse {
  return {
    places: [
      {
        code: "NYSE",
        name: "New York Stock Exchange",
        city: "New York",
        latitude: 40.7519,
        longitude: -73.982,
        timezone: "America/New_York",
        sessionState: "OPEN",
        nextChangeAt: "2026-10-27T20:00:00Z",
        nextSessionState: "CLOSED",
        referenceSymbol: "KO",
        referenceName: "Coca-Cola",
        instruments: [{ assetClass: "EQUITY", instruments: 345 }],
        officialOrigin: {
          name: "New York Stock Exchange",
          url: "https://www.nyse.com/",
          dataDate: "2026-10-28",
          retrievedAt: "2026-11-05T09:30:00Z",
        },
      },
      {
        code: "EURONEXT_PARIS",
        name: "Euronext Paris",
        city: "Paris",
        latitude: 48.8686,
        longitude: 2.3314,
        timezone: "Europe/Paris",
        sessionState: "CLOSED",
        nextChangeAt: "2026-10-28T06:15:00Z",
        nextSessionState: "PRE_OPEN",
        referenceSymbol: "AIR",
        referenceName: "Airbus",
        instruments: [{ assetClass: "EQUITY", instruments: 39 }],
        officialOrigin: {
          name: "Euronext Paris",
          url: "https://www.euronext.com/en/markets/paris",
          dataDate: "2026-10-28",
          retrievedAt: "2026-11-05T09:30:00Z",
        },
      },
      {
        code: "FOREX",
        name: "Marché des changes (Forex, de gré à gré)",
        city: null,
        latitude: null,
        longitude: null,
        timezone: "America/New_York",
        sessionState: "OPEN",
        nextChangeAt: "2026-10-30T21:00:00Z",
        nextSessionState: "CLOSED",
        referenceSymbol: "EURUSD",
        referenceName: "Euro / Dollar américain",
        instruments: [{ assetClass: "FOREX", instruments: 44 }],
        officialOrigin: null,
      },
    ],
    locationSource: {
      code: "NATURAL_EARTH",
      name: "Natural Earth, Populated Places 1:10m v5.1.2",
      url: "https://www.naturalearthdata.com",
      licence: "Domaine public",
      retrievedAt: null,
    },
    ...overrides,
  };
}

export function fakeQuote(overrides: Partial<QuoteResponse> = {}): QuoteResponse {
  const generatedAt = overrides.generatedAt ?? "2026-10-27T14:00:00Z";
  return {
    symbol: "KO",
    price: "91.41",
    previousClose: "91.18",
    open: "91.20",
    high: "91.50",
    low: "91.10",
    change: "0.23",
    changeRatio: "0.002522",
    volume: 1_234_567,
    sequence: 10,
    generatedAt,
    // Prix simulé : daté de sa publication
    quotedAt: generatedAt,
    source: "SIMULATED",
    feedInterruptedSince: null,
    ...overrides,
  };
}

export const FAKE_QUOTES: QuoteResponse[] = [
  fakeQuote(),
  fakeQuote({
    symbol: "AIR",
    price: "190.50",
    previousClose: "192.74",
    change: "-2.24",
    changeRatio: "-0.011622",
  }),
  fakeQuote({
    symbol: "EURUSD",
    price: "1.11306",
    previousClose: "1.11300",
    change: "0.00006",
    changeRatio: "0.000054",
    volume: 0,
  }),
];

export function fakeMarketStatus(
  overrides: Partial<MarketStatusResponse> = {},
): MarketStatusResponse {
  return {
    mode: "SIMULATED",
    source: "SIMULATED",
    isFeedRunning: true,
    isSessionScheduleEnforced: true,
    tickIntervalMs: 1000,
    heartbeatAt: "2026-10-27T14:00:00Z",
    replay: null,
    realDelayed: null,
    ...overrides,
  };
}

/** Cotations (core-api) et état du fil des prix (market-engine). */
/** Les plus fortes variations, en valeur absolue, comme le serveur (à égalité : le symbole). */
function strongestMoves(quotes: QuoteResponse[], count: number): QuoteResponse[] {
  return [...quotes]
    .sort(
      (first, second) =>
        Math.abs(Number(second.changeRatio)) - Math.abs(Number(first.changeRatio)) ||
        first.symbol.localeCompare(second.symbol),
    )
    .slice(0, count);
}

export function quoteHandlers(
  quotes: QuoteResponse[] = FAKE_QUOTES,
  status: MarketStatusResponse = fakeMarketStatus(),
): Record<string, FakeHandler> {
  return {
    // Comme le serveur : « ?symbol= » restreint aux instruments demandés
    "GET /api/v1/quotes": (_init, url) => {
      const asked = url.searchParams.getAll("symbol");
      return jsonResponse(
        200,
        asked.length === 0 ? quotes : quotes.filter((quote) => asked.includes(quote.symbol)),
      );
    },
    "GET /api/v1/quotes/movers": (_init, url) =>
      jsonResponse(200, strongestMoves(quotes, Number(url.searchParams.get("count") ?? "5"))),
    "GET /api/v1/market/status": () => jsonResponse(200, status),
  };
}

export const YAHOO_SOURCE: DataSourceResponse = {
  code: "YAHOO_FINANCE",
  name: "Yahoo Finance (graphique journalier)",
  url: "https://finance.yahoo.com",
  licence: "Conditions d'utilisation de Yahoo : usage personnel",
  retrievedAt: "2026-10-27T22:58:00Z",
};

export const SIMULATED_SOURCE: DataSourceResponse = {
  code: "SIMULATED",
  name: "Moteur de marché Floorlight (mode Simulé)",
  url: null,
  licence: "Données produites par un modèle mathématique (ADR-007 D5)",
  retrievedAt: null,
};

/** Airbus : trois journées réelles (Yahoo), puis la journée du moteur (Simulé). */
export const AIRBUS_DAILY_CANDLES: CandleResponse[] = [
  {
    time: "2026-10-22T00:00:00Z",
    open: "170.20",
    high: "176.10",
    low: "169.80",
    close: "175.00",
    volume: 1_200_000,
    source: "YAHOO_FINANCE",
  },
  {
    time: "2026-10-23T00:00:00Z",
    open: "175.00",
    high: "175.40",
    low: "168.40",
    close: "172.00",
    volume: 1_500_000,
    source: "YAHOO_FINANCE",
  },
  {
    time: "2026-10-26T00:00:00Z",
    open: "172.00",
    high: "193.60",
    low: "171.50",
    close: "193.40",
    volume: 2_100_000,
    source: "YAHOO_FINANCE",
  },
  {
    time: "2026-10-27T00:00:00Z",
    open: "192.74",
    high: "192.90",
    low: "190.10",
    close: "190.50",
    volume: 300_000,
    source: "SIMULATED",
  },
];

/** Bougies d'une minute, la dernière à 14:00 UTC (heure des cotations simulées des tests). */
export const AIRBUS_MINUTE_CANDLES: CandleResponse[] = [
  {
    time: "2026-10-27T13:59:00Z",
    open: "190.40",
    high: "190.60",
    low: "190.30",
    close: "190.45",
    volume: 2_000,
    source: "SIMULATED",
  },
  {
    time: "2026-10-27T14:00:00Z",
    open: "190.45",
    high: "190.55",
    low: "190.40",
    close: "190.50",
    volume: 1_000,
    source: "SIMULATED",
  },
];

/**
 * Bougies d'un instrument selon l'unité de temps demandée (?timeframe=…) ; une unité absente
 * répond sans bougie. Les paramètres reçus sont gardés dans `requests`.
 */
export function candleHandlers(
  symbol: string,
  byTimeframe: Partial<Record<Timeframe, CandleResponse[]>>,
  requests: URLSearchParams[] = [],
): Record<string, FakeHandler> {
  return {
    [`GET /api/v1/market/instruments/${symbol}/candles`]: (_init, url) => {
      requests.push(url.searchParams);
      const timeframe = (url.searchParams.get("timeframe") ?? "D1") as Timeframe;
      const candles = byTimeframe[timeframe] ?? [];
      const codes = new Set(candles.map((candle) => candle.source));
      const response: CandlesResponse = {
        symbol,
        timeframe,
        candles,
        sources: [YAHOO_SOURCE, SIMULATED_SOURCE].filter((source) => codes.has(source.code)),
      };
      return jsonResponse(200, response);
    },
  };
}

export function fakeEngineSettings(
  overrides: Partial<EngineSettingsResponse> = {},
): EngineSettingsResponse {
  return {
    mode: "SIMULATED",
    availableModes: ["SIMULATED", "HISTORICAL_REPLAY", "REAL_DELAYED"],
    replaySpeed: 60,
    defaultMode: "REAL_DELAYED",
    defaultReplaySpeed: 60,
    minReplaySpeed: 1,
    maxReplaySpeed: 1000,
    replayStartDate: null,
    replayAvailableFrom: "2007-01-03",
    replayAvailableTo: "2026-10-26",
    tickIntervalMs: 1000,
    isSessionScheduleEnforced: true,
    version: 4,
    updatedAt: "2026-10-27T22:00:00Z",
    ...overrides,
  };
}

/**
 * Réglages du moteur (ADM-06) : la lecture rend `settings` ; une modification est passée à
 * `onUpdate`, qui choisit la réponse (par défaut, les réglages modifiés, version suivante).
 */
export function engineSettingsHandlers(
  settings: EngineSettingsResponse = fakeEngineSettings(),
  onUpdate?: (body: EngineSettingsUpdate) => Response,
): Record<string, FakeHandler> {
  let current = settings;
  return {
    "GET /api/v1/market/engine-settings": () => jsonResponse(200, current),
    "PUT /api/v1/market/engine-settings": (init) => {
      const body = sentJson(init) as EngineSettingsUpdate;
      if (onUpdate !== undefined) {
        return onUpdate(body);
      }
      current = {
        ...current,
        mode: body.mode,
        replaySpeed: body.replaySpeed,
        replayStartDate: body.replayStartDate ?? null,
        version: current.version + 1,
      };
      return jsonResponse(200, current);
    },
  };
}

/** Un instrument ou une courbe tels qu'à leur création : valeurs par défaut = valeurs en vigueur. */
function atDefaults<Item extends { parameters: ParameterValue[] }>(
  item: Item,
): Item & { defaults: ParameterValue[] } {
  return { ...item, defaults: item.parameters };
}

export const FAKE_MODEL_PARAMETERS: ModelParametersResponse = {
  instruments: [
    atDefaults({
      symbol: "KO",
      name: "Coca-Cola",
      assetClass: "EQUITY",
      currency: "USD",
      model: "MERTON",
      parameters: [
        { name: "drift", value: 0.06 },
        { name: "volatility", value: 0.19 },
        { name: "jumpIntensity", value: 0.5 },
        { name: "jumpMean", value: -0.04 },
        { name: "jumpVolatility", value: 0.06 },
      ],
      version: 3,
      updatedAt: "2026-10-27T22:00:00Z",
    }),
    atDefaults({
      symbol: "UST-2028",
      name: "Trésor US 3,75 % 2028",
      assetClass: "BOND",
      currency: "USD",
      model: "YIELD_CURVE",
      parameters: [],
      version: 1,
      updatedAt: "2026-10-27T22:00:00Z",
    }),
    atDefaults({
      symbol: "CL",
      name: "Pétrole WTI",
      assetClass: "COMMODITY",
      currency: "USD",
      model: "MEAN_REVERTING",
      parameters: [
        { name: "meanReversion", value: 1 },
        { name: "longTermPrice", value: 100.15 },
        { name: "volatility", value: 0.4 },
      ],
      version: 1,
      updatedAt: "2026-10-27T22:00:00Z",
    }),
  ],
  curves: [
    atDefaults({
      currency: "USD",
      parameters: [
        { name: "meanReversion", value: 0.5 },
        { name: "levelVolatility", value: 0.008 },
        { name: "slopeVolatility", value: 0.01 },
        { name: "curvatureVolatility", value: 0.015 },
      ],
      version: 1,
      updatedAt: "2026-10-27T22:00:00Z",
    }),
  ],
  limits: [
    { name: "drift", minimum: -0.5, maximum: 0.5 },
    { name: "volatility", minimum: 0.01, maximum: 2 },
    { name: "jumpIntensity", minimum: 0, maximum: 50 },
    { name: "jumpMean", minimum: -0.5, maximum: 0.5 },
    { name: "jumpVolatility", minimum: 0, maximum: 1 },
    { name: "meanReversion", minimum: 0.01, maximum: 50 },
    { name: "longTermPrice", minimum: 0.0001, maximum: 1_000_000 },
    { name: "levelVolatility", minimum: 0, maximum: 0.05 },
    { name: "slopeVolatility", minimum: 0, maximum: 0.05 },
    { name: "curvatureVolatility", minimum: 0, maximum: 0.05 },
  ],
};

/**
 * Paramètres des modèles (ADM-06) : la lecture rend `parameters` ; une modification d'instrument
 * est passée à `onUpdate`, qui choisit la réponse (par défaut, l'instrument avec ces valeurs).
 */
export function modelParametersHandlers(
  parameters: ModelParametersResponse = FAKE_MODEL_PARAMETERS,
  onUpdate?: (body: ParametersUpdate) => Response,
): Record<string, FakeHandler> {
  return {
    "GET /api/v1/market/model-parameters": () => jsonResponse(200, parameters),
    "PUT /api/v1/market/model-parameters/instruments/KO": (init) => {
      const body = sentJson(init) as ParametersUpdate;
      if (onUpdate !== undefined) {
        return onUpdate(body);
      }
      const coca = parameters.instruments[0];
      return jsonResponse(200, { ...coca, parameters: body.parameters, version: body.version + 1 });
    },
    "PUT /api/v1/market/model-parameters/curves/USD": (init) => {
      const body = sentJson(init) as ParametersUpdate;
      return jsonResponse(200, { ...parameters.curves[0], parameters: body.parameters });
    },
  };
}

function executionClass(
  assetClass: ExecutionParametersResponse["assetClass"],
  spreadBps: string,
  commissionBps: string,
  defaultDailyVolume: string,
): ExecutionParametersResponse {
  return {
    assetClass,
    spreadBps,
    commissionBps,
    impactCoefficient: "0.5",
    maxParticipation: "0.05",
    defaultAnnualVolatility: "0.25",
    defaultDailyVolume,
    defaults: {
      spreadBps,
      commissionBps,
      impactCoefficient: "0.5",
      maxParticipation: "0.05",
      defaultAnnualVolatility: "0.25",
      defaultDailyVolume,
    },
    version: 1,
    updatedAt: "2026-10-28T09:00:00Z",
  };
}

export const FAKE_EXECUTION_MODEL: ExecutionModelResponse = {
  modelVersion: "1.0.0",
  assetClasses: [
    executionClass("EQUITY", "5", "10", "1000000"),
    executionClass("BOND", "4", "5", "100000"),
    executionClass("COMMODITY", "5", "5", "200000"),
    executionClass("FOREX", "2", "0", "1000000000"),
  ],
};

/** Coûts d'exécution (TRD-02, ADM-06) : lecture, et modification des actions. */
export function executionParametersHandlers(
  model: ExecutionModelResponse = FAKE_EXECUTION_MODEL,
  onUpdate?: (body: ExecutionParametersUpdate) => Response,
): Record<string, FakeHandler> {
  return {
    "GET /api/v1/market/execution-parameters": () => jsonResponse(200, model),
    "PUT /api/v1/market/execution-parameters/EQUITY": (init) => {
      const body = sentJson(init) as ExecutionParametersUpdate;
      if (onUpdate !== undefined) {
        return onUpdate(body);
      }
      return jsonResponse(200, { ...model.assetClasses[0], ...body, version: body.version + 1 });
    },
  };
}

export function fakeNewsFeed(overrides: Partial<NewsFeedResponse> = {}): NewsFeedResponse {
  return {
    code: "ECB_PRESS",
    source: "ECB_RSS",
    publisher: "Banque centrale européenne",
    url: "https://www.ecb.europa.eu/rss/press.html",
    language: "en",
    symbols: [],
    zones: ["EA"],
    theme: "CENTRAL_BANKS",
    isActive: true,
    lastFetchedAt: "2026-10-28T03:00:00Z",
    lastError: null,
    articleCount: 15,
    version: 2,
    updatedAt: "2026-10-27T22:00:00Z",
    ...overrides,
  };
}

export const FAKE_NEWS_FEEDS: NewsFeedsResponse = {
  feeds: [
    fakeNewsFeed(),
    fakeNewsFeed({
      code: "BOE_NEWS",
      source: "BOE_RSS",
      publisher: "Banque d'Angleterre",
      url: "https://www.bankofengland.co.uk/rss/news",
      zones: ["GB"],
      lastError: "HTTP 404",
      articleCount: 0,
    }),
    fakeNewsFeed({
      code: "YAHOO_KO",
      source: "YAHOO_FINANCE_RSS",
      publisher: "Yahoo Finance",
      url: "https://feeds.finance.yahoo.com/rss/2.0/headline?s=KO&region=US&lang=en-US",
      symbols: ["KO"],
      zones: [],
      isActive: false,
    }),
  ],
  sources: [
    { code: "ECB_RSS", name: "Banque centrale européenne, communiqués de presse (flux RSS)" },
    { code: "YAHOO_FINANCE_RSS", name: "Yahoo Finance, titres par instrument (flux RSS)" },
  ],
};

/** Flux d'actualités (ADM-02) : chaque écriture est passée à `onWrite`, qui choisit la réponse. */
export function newsFeedsHandlers(
  feeds: NewsFeedsResponse = FAKE_NEWS_FEEDS,
  onWrite?: (body: unknown) => Response,
): Record<string, FakeHandler> {
  const answer = (status: number) => (init?: RequestInit) => {
    const body = sentJson(init);
    return onWrite === undefined
      ? jsonResponse(status, fakeNewsFeed(body as Partial<NewsFeedResponse>))
      : onWrite(body);
  };
  return {
    "GET /api/v1/market/news-feeds": () => jsonResponse(200, feeds),
    "POST /api/v1/market/news-feeds": answer(201),
    "PUT /api/v1/market/news-feeds/ECB_PRESS": answer(200),
    "PUT /api/v1/market/news-feeds/ECB_PRESS/status": answer(200),
  };
}

export function fakeManagedInstrument(
  overrides: Partial<AdminInstrumentResponse> = {},
): AdminInstrumentResponse {
  return {
    symbol: "KO",
    name: "Coca-Cola",
    assetClass: "EQUITY",
    marketCode: "NYSE",
    currency: "USD",
    tickSize: "0.01",
    lotSize: "1",
    description: "Action : une part du capital de l'entreprise, cotée en bourse.",
    historySymbol: "KO",
    terms: { sector: "CONSUMER_STAPLES" },
    referencePrice: "91.18",
    isActive: true,
    version: 1,
    updatedAt: "2026-10-27T22:00:00Z",
    ...overrides,
  };
}

export const FAKE_MANAGED_INSTRUMENTS: AdminInstrumentResponse[] = [
  fakeManagedInstrument(),
  fakeManagedInstrument({
    symbol: "SAN",
    name: "Sanofi",
    marketCode: "EURONEXT_PARIS",
    currency: "EUR",
    historySymbol: "SAN.PA",
    terms: { sector: "HEALTH_CARE" },
    referencePrice: "75.15",
    isActive: false,
  }),
  fakeManagedInstrument({
    symbol: "UST-2028",
    name: "Trésor US 3,75 % 2028",
    assetClass: "BOND",
    marketCode: "BONDS_US",
    tickSize: "0.001",
    historySymbol: null,
    terms: {
      issuer: "Trésor des États-Unis",
      couponRate: "0.0375",
      maturityDate: "2028-10-31",
      couponFrequency: 2,
    },
    referencePrice: "98.278",
  }),
];

export const FAKE_INSTRUMENT_CHOICES: InstrumentChoicesResponse = {
  markets: [
    {
      assetClass: "EQUITY",
      markets: [
        { code: "NYSE", name: "New York Stock Exchange" },
        { code: "EURONEXT_PARIS", name: "Euronext Paris" },
      ],
    },
    {
      assetClass: "BOND",
      markets: [
        { code: "BONDS_US", name: "Bons du Trésor américain (de gré à gré)" },
        { code: "BONDS_EUR", name: "Emprunts d'État de la zone euro (de gré à gré)" },
      ],
    },
    {
      assetClass: "COMMODITY",
      markets: [{ code: "CME_GLOBEX", name: "CME Globex" }],
    },
    {
      assetClass: "FOREX",
      markets: [{ code: "FOREX", name: "Marché des changes" }],
    },
  ],
};

export const FAKE_DATA_SOURCES: AdminDataSourceResponse[] = [
  {
    code: "YAHOO_FINANCE",
    name: "Yahoo Finance (graphique journalier)",
    kind: "DATASET",
    url: "https://finance.yahoo.com",
    licence: "Conditions d'utilisation de Yahoo : usage personnel et pédagogique",
    retrievedAt: "2026-10-27T23:10:00Z",
    cadence: "Importé à la demande",
    state: "IMPORT",
    version: 1,
    updatedAt: "2026-10-27T22:00:00Z",
  },
  {
    code: "BBC_RSS",
    name: "BBC News",
    kind: "RSS",
    url: "https://www.bbc.com/news",
    licence: "Titres et liens seulement",
    retrievedAt: "2026-10-20T10:00:00Z",
    cadence: "Toutes les 15 minutes",
    state: "LATE",
    version: 1,
    updatedAt: "2026-10-27T22:00:00Z",
  },
  {
    code: "SIMULATED",
    name: "Moteur de marché Floorlight (mode Simulé)",
    kind: "MODEL",
    url: null,
    licence: "Données produites par un modèle mathématique (ADR-007 D5)",
    retrievedAt: null,
    cadence: "",
    state: "INTERNAL",
    version: 1,
    updatedAt: "2026-10-27T22:00:00Z",
  },
];

export const FAKE_DATA_REFRESHES: DataRefreshResponse[] = [
  { feed: "NEWS", requestedAt: null, handledAt: null },
  {
    feed: "OFFICIAL_DATA",
    requestedAt: "2026-10-27T09:00:00Z",
    handledAt: "2026-10-27T09:00:40Z",
  },
];

/** Un instrument ouvert dans l'administration : ses liens officiels et son historique. */
function fakeManagedDetail(instrument: AdminInstrumentResponse): AdminInstrumentDetailResponse {
  return {
    ...instrument,
    officialLinks: fakeInstrumentDetail().officialLinks,
    linkNote: null,
    history: FAKE_INSTRUMENT_HISTORY,
  };
}

/** Une page des instruments gérés, filtrée par état et par texte comme le fait le serveur. */
export function fakeManagedInstrumentPage(params: URLSearchParams): AdminInstrumentPageResponse {
  const status = params.get("status") ?? "ALL";
  const text = normalizeForSearch(params.get("query") ?? "");
  const items = FAKE_MANAGED_INSTRUMENTS.filter(
    (instrument) =>
      (status === "ALL" || instrument.isActive === (status === "ACTIVE")) &&
      [instrument.symbol, instrument.name].some((value) =>
        normalizeForSearch(value).includes(text),
      ),
  );
  return { items, page: 0, size: 50, totalCount: items.length };
}

/**
 * Instruments et sources gérés (ADM-02) : chaque écriture est passée à `onWrite`, qui choisit la
 * réponse (par défaut, l'instrument ou la source modifiés).
 */
export function instrumentAdminHandlers(
  onWrite?: (body: unknown) => Response,
): Record<string, FakeHandler> {
  const instrumentAnswer = (status: number) => (init?: RequestInit) => {
    const body = sentJson(init);
    return onWrite === undefined
      ? jsonResponse(status, fakeManagedInstrument(body as Partial<AdminInstrumentResponse>))
      : onWrite(body);
  };
  return {
    "GET /api/v1/market/admin/instruments": (_init, url) =>
      jsonResponse(200, fakeManagedInstrumentPage(url.searchParams)),
    "GET /api/v1/market/admin/instruments/choices": () =>
      jsonResponse(200, FAKE_INSTRUMENT_CHOICES),
    ...Object.fromEntries(
      FAKE_MANAGED_INSTRUMENTS.map((instrument) => [
        `GET /api/v1/market/admin/instruments/${instrument.symbol}`,
        () => jsonResponse(200, fakeManagedDetail(instrument)),
      ]),
    ),
    "PUT /api/v1/market/admin/instruments/KO": instrumentAnswer(200),
    "PUT /api/v1/market/admin/instruments/KO/status": instrumentAnswer(200),
    "GET /api/v1/market/data-sources": () => jsonResponse(200, FAKE_DATA_SOURCES),
    "GET /api/v1/market/admin/data-refreshes": () => jsonResponse(200, FAKE_DATA_REFRESHES),
    "POST /api/v1/market/admin/data-refreshes/NEWS": () =>
      jsonResponse(202, {
        feed: "NEWS",
        requestedAt: "2026-10-28T09:00:00Z",
        handledAt: null,
      }),
    "PUT /api/v1/market/data-sources/YAHOO_FINANCE": (init) =>
      jsonResponse(200, { ...FAKE_DATA_SOURCES[0], ...(sentJson(init) as object) }),
  };
}

/** Courbe d'indicateur sur les bougies d'Airbus (valeurs choisies pour les tests). */
function indicatorLine(key: string, label: string, values: number[]) {
  return {
    key,
    label,
    points: AIRBUS_DAILY_CANDLES.slice(-values.length).map((candle, index) => ({
      time: candle.time,
      value: values[index] ?? 0,
    })),
  };
}

export const FAKE_INDICATORS: Record<string, IndicatorResponse> = {
  "SMA:20": {
    spec: "SMA:20",
    kind: "SMA",
    pane: "PRICE",
    lines: [indicatorLine("sma", "SMA 20", [180.1, 182.4, 185.0, 186.2])],
  },
  "RSI:14": {
    spec: "RSI:14",
    kind: "RSI",
    pane: "OWN",
    lines: [indicatorLine("rsi", "RSI 14", [55.0, 61.2, 68.4, 72.34])],
  },
  "MACD:12:26:9": {
    spec: "MACD:12:26:9",
    kind: "MACD",
    pane: "OWN",
    lines: [
      indicatorLine("macd", "MACD", [1.2, 1.5]),
      indicatorLine("signal", "Signal 9", [1.0, 1.3]),
      indicatorLine("histogram", "Histogramme", [0.2, -0.1]),
    ],
  },
};

/** Indicateurs d'un instrument : un par écriture demandée (?specs=…), dans l'ordre demandé. */
export function indicatorHandlers(
  symbol: string,
  requests: URLSearchParams[] = [],
): Record<string, FakeHandler> {
  return {
    [`GET /api/v1/market/instruments/${symbol}/indicators`]: (_init, url) => {
      requests.push(url.searchParams);
      const response: IndicatorsResponse = {
        symbol,
        timeframe: (url.searchParams.get("timeframe") ?? "D1") as Timeframe,
        indicators: url.searchParams
          .getAll("specs")
          .flatMap((spec) => (FAKE_INDICATORS[spec] === undefined ? [] : [FAKE_INDICATORS[spec]])),
      };
      return jsonResponse(200, response);
    },
  };
}

const ZONE_CURRENCIES: Record<Zone, string> = {
  US: "USD",
  EA: "EUR",
  GB: "GBP",
  JP: "JPY",
  CH: "CHF",
  TN: "TND",
};

/** Dernier jour d'une période « 2026-09 » ou « 2026-Q2 » (au format de l'API). */
function periodEnd(period: string): string {
  const quarter = /^(\d{4})-Q([1-4])$/.exec(period);
  const [year, month] =
    quarter === null ? period.split("-").map(Number) : [Number(quarter[1]), Number(quarter[2]) * 3];
  return new Date(Date.UTC(year ?? 0, month ?? 0, 0)).toISOString().slice(0, 10);
}

/** Un chiffre publié d'une période close, sans date d'observation ni de mise à jour. */
function figure(
  period: string,
  value: number,
  source: string,
  dates: Partial<Pick<MacroFigureResponse, "observedOn" | "sourceUpdatedOn">> = {},
): MacroFigureResponse {
  return {
    period,
    periodEnd: periodEnd(period),
    value,
    source,
    observedOn: null,
    sourceUpdatedOn: null,
    ...dates,
  };
}

/** Taux directeur américain de septembre 2026, sauf ce qui est précisé. */
export function fakeMacroIndicator(
  zone: Zone,
  kind: MacroIndicatorKind,
  overrides: Partial<MacroIndicatorResponse> = {},
): MacroIndicatorResponse {
  return {
    zone,
    currency: ZONE_CURRENCIES[zone],
    kind,
    frequency: "M",
    latest: figure("2026-09", 0.03875, "BIS_STATISTICS"),
    previous: figure("2026-08", 0.03625, "BIS_STATISTICS"),
    change: 0.0025,
    source: "BIS_STATISTICS",
    ...overrides,
  };
}

type MacroRow = [Zone, MacroIndicatorKind, string, number, string, number, string];

/** L'instantané de la migration 0006 (chiffres récupérés le 28/10/2026), publiés en %. */
const MACRO_ROWS: MacroRow[] = [
  ["US", "POLICY_RATE", "2026-09", 3.875, "2026-08", 3.625, "BIS_STATISTICS"],
  ["US", "INFLATION", "2026-08", 3.396548, "2026-07", 3.364825, "BIS_STATISTICS"],
  ["US", "UNEMPLOYMENT", "2026-09", 4.2, "2026-08", 4.1, "OECD_DATA"],
  ["US", "GDP_GROWTH", "2026-Q2", 2.191575, "2026-Q1", 2.639173, "OECD_DATA"],
  ["EA", "POLICY_RATE", "2026-09", 2.5, "2026-08", 2.25, "BIS_STATISTICS"],
  ["EA", "INFLATION", "2026-08", 3.248577, "2026-07", 2.942874, "BIS_STATISTICS"],
  ["EA", "UNEMPLOYMENT", "2026-08", 6.5, "2026-07", 6.5, "ECB_DATA"],
  ["EA", "GDP_GROWTH", "2026-Q1", 0.488933, "2025-Q4", 1.065884, "ECB_DATA"],
  ["GB", "POLICY_RATE", "2026-09", 3.75, "2026-08", 3.75, "BIS_STATISTICS"],
  ["GB", "INFLATION", "2026-08", 3.086863, "2026-07", 2.805755, "BIS_STATISTICS"],
  ["GB", "UNEMPLOYMENT", "2026-07", 4.7, "2026-06", 4.9, "OECD_DATA"],
  ["GB", "GDP_GROWTH", "2026-Q2", 1.372599, "2026-Q1", 0.842683, "OECD_DATA"],
  ["JP", "POLICY_RATE", "2026-09", 1.25, "2026-08", 1, "BIS_STATISTICS"],
  ["JP", "INFLATION", "2026-07", 1.898102, "2026-06", 1.701702, "BIS_STATISTICS"],
  ["JP", "UNEMPLOYMENT", "2026-08", 2.5, "2026-07", 2.4, "OECD_DATA"],
  ["JP", "GDP_GROWTH", "2026-Q2", 0.726654, "2026-Q1", 0.48884, "OECD_DATA"],
  ["CH", "POLICY_RATE", "2026-09", 0, "2026-08", 0, "BIS_STATISTICS"],
  ["CH", "INFLATION", "2026-08", 0.807246, "2026-07", 0.354234, "BIS_STATISTICS"],
  ["CH", "UNEMPLOYMENT", "2026-Q2", 5.032409, "2026-Q1", 5.066556, "OECD_DATA"],
  ["CH", "GDP_GROWTH", "2026-Q2", 2.632421, "2026-Q1", 0.716614, "OECD_DATA"],
];

/** Taux décimal de l'API, arrondi à 8 décimales : 3.875 (%) → 0.03875. */
function rateFromPercent(percent: number): number {
  return Math.round(percent * 1e6) / 1e8;
}

export const FAKE_MACRO_INDICATORS: MacroIndicatorResponse[] = MACRO_ROWS.map(
  ([zone, kind, period, percent, previousPeriod, previousPercent, source]) =>
    fakeMacroIndicator(zone, kind, {
      frequency: period.includes("-Q") ? "Q" : "M",
      latest: figure(period, rateFromPercent(percent), source),
      previous: figure(previousPeriod, rateFromPercent(previousPercent), source),
      change: rateFromPercent(percent - previousPercent),
      source,
    }),
);

export const MACRO_SOURCES: DataSourceResponse[] = [
  {
    code: "BIS_STATISTICS",
    name: "Banque des règlements internationaux (BRI), taux directeurs et prix à la consommation",
    url: "https://data.bis.org",
    licence:
      "Conditions d'utilisation des statistiques de la BRI : réutilisation libre en citant la BRI comme source",
    retrievedAt: "2026-10-28T01:00:00Z",
  },
  {
    code: "ECB_DATA",
    name: "Banque centrale européenne, portail de données : chômage et PIB de la zone euro",
    url: "https://data.ecb.europa.eu",
    licence: "Réutilisation libre avec mention de la source (politique de la BCE)",
    retrievedAt: "2026-10-28T01:00:00Z",
  },
  {
    code: "OECD_DATA",
    name: "OCDE, Data Explorer : taux de chômage et croissance du PIB",
    url: "https://data-explorer.oecd.org",
    licence:
      "Accès ouvert de l'OCDE (licence CC BY 4.0 par défaut depuis le 01/07/2024) : citation de la source obligatoire",
    retrievedAt: "2026-10-28T01:00:00Z",
  },
];

export const FAKE_MACRO_RESPONSE: MacroIndicatorsResponse = {
  indicators: FAKE_MACRO_INDICATORS,
  sources: MACRO_SOURCES,
};

/** Calendrier économique (migration 0023) : une heure publiée (BEA), un jour seul (BCE). */
export const FAKE_ECONOMIC_CALENDAR: EconomicCalendarResponse = {
  events: [
    {
      source: "BEA_CALENDAR",
      zone: "US",
      category: "GDP",
      title: "GDP (Advance Estimate), 3rd Quarter 2026",
      day: "2026-10-29",
      startsAt: "2026-10-29T12:30:00Z",
      isTentative: false,
    },
    {
      source: "FOMC_CALENDAR",
      zone: "US",
      category: "CENTRAL_BANK",
      title: "FOMC meeting",
      day: "2027-01-27",
      startsAt: null,
      isTentative: true,
    },
  ],
  sources: [
    {
      code: "BEA_CALENDAR",
      name: "Bureau of Economic Analysis (États-Unis) : calendrier des publications",
      url: "https://www.bea.gov/news/schedule",
      licence: "Œuvre du gouvernement fédéral des États-Unis (domaine public) : source citée",
      retrievedAt: "2026-10-29T09:41:05Z",
    },
    {
      code: "FOMC_CALENDAR",
      name: "Réserve fédérale des États-Unis : calendrier des réunions du FOMC",
      url: "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm",
      licence: "Domaine public (Conseil de la Réserve fédérale)",
      retrievedAt: "2026-10-29T09:40:06Z",
    },
  ],
  otherCalendars: [
    {
      zone: "GB",
      name: "Banque d'Angleterre : réunions du Comité de politique monétaire",
      url: "https://www.bankofengland.co.uk/monetary-policy/upcoming-mpc-dates",
      reason: "Ses conditions limitent la réutilisation à un usage personnel ou interne.",
    },
  ],
};

/** Zone Tunisie (migration 0022) : taux de la BCT du mois en cours, inflation de l'INS. */
export const FAKE_TUNISIA_INDICATORS: MacroIndicatorResponse[] = [
  fakeMacroIndicator("TN", "POLICY_RATE", {
    latest: figure("2026-10", 0.07, "BCT_INDICATORS", { observedOn: "2026-10-28" }),
    previous: figure("2026-09", 0.07, "BCT_INDICATORS"),
    change: 0,
    source: "BCT_INDICATORS",
  }),
  fakeMacroIndicator("TN", "INFLATION", {
    latest: figure("2026-09", 0.056, "INS_TUNISIA", { sourceUpdatedOn: "2026-10-05" }),
    previous: figure("2026-08", 0.054, "INS_TUNISIA", { sourceUpdatedOn: "2026-10-05" }),
    change: 0.002,
    source: "INS_TUNISIA",
  }),
];

export const TUNISIA_SOURCES: DataSourceResponse[] = [
  {
    code: "BCT_INDICATORS",
    name: "Banque centrale de Tunisie : taux d'intérêt directeur",
    url: "https://www.bct.gov.tn/bct/siteprod/index.jsp",
    licence: "Conditions d'utilisation de la BCT : usage exclusivement personnel",
    retrievedAt: "2026-10-29T09:38:44Z",
  },
  {
    code: "INS_TUNISIA",
    name: "Institut National de la Statistique (Tunisie) : inflation sur un an",
    url: "https://www.ins.tn/statistiques/90",
    licence: "Licence ouverte de l'INS",
    retrievedAt: "2026-10-29T09:39:13Z",
  },
];

const SEC_SOURCE: DataSourceResponse = {
  code: "SEC_EDGAR",
  name: "U.S. Securities and Exchange Commission, EDGAR : comptes XBRL des rapports annuels 10-K (sociétés américaines) et 20-F (sociétés étrangères)",
  url: "https://www.sec.gov/search-filings",
  licence:
    "Informations publiques de la SEC : copie et diffusion libres, en citant la SEC comme source",
  retrievedAt: "2026-10-28T01:51:18Z",
};

const KO_10K = "https://www.sec.gov/Archives/edgar/data/21344/000162828026010047/";

type FigureRow = [
  EquityFundamentalsResponse["figures"][number]["metric"],
  string,
  string,
  string | null,
];

/** Comptes 2025 et 2024 de Coca-Cola (migration 0007), au cours simulé de 70,00 USD. */
const KO_FIGURES: FigureRow[] = [
  ["REVENUE", "47941000000", "47061000000", "0.0187"],
  ["NET_INCOME", "13107000000", "10631000000", "0.2329"],
  ["DILUTED_EPS", "3.04", "2.46", "0.2358"],
  ["DIVIDEND_PER_SHARE", "2.04", "1.94", "0.0515"],
  ["FINANCIAL_DEBT", "45492000000", "44522000000", null],
  ["CASH", "10270000000", "10828000000", null],
  ["EQUITY", "32169000000", "24856000000", null],
];

export const KO_EQUITY_FUNDAMENTALS: EquityFundamentalsResponse = {
  fiscalYear: 2025,
  figures: KO_FIGURES.map(([metric, value, previousValue, growth]) => ({
    metric,
    value,
    currency: "USD",
    periodEnd: "2025-12-31",
    previousValue,
    growth,
    dividendBasis: metric === "DIVIDEND_PER_SHARE" ? "PAID" : null,
    concepts: "us-gaap:Revenues",
    source: "SEC_EDGAR",
    filingUrl: KO_10K,
  })),
  isNewerReportExpected: false,
  price: { value: "70.00", currency: "USD", source: "SIMULATED", at: "2026-10-27T14:00:00Z" },
  conversion: null,
  ratios: {
    priceEarnings: "23.0263",
    dividendYield: "0.0291",
    netDebt: "35222000000",
    gearing: "1.0949",
    bankLeverage: null,
  },
  ratiosStatus: "COMPUTED",
};

/** Fiche fondamentale d'un instrument du faux catalogue : Coca-Cola, ou une paire de devises. */
export function fakeFundamentals(detail: InstrumentDetail): FundamentalsResponse {
  const empty: FundamentalsResponse = {
    symbol: detail.symbol,
    assetClass: detail.assetClass,
    equity: null,
    currencyPair: null,
    bond: null,
    commodity: null,
    sources: [],
    accountsUnavailableReason: null,
  };
  if (detail.bond !== null) {
    return {
      ...empty,
      bond: FAKE_US_BOND_FUNDAMENTALS,
      sources: [CREDIT_RATINGS_SOURCE, SIMULATED_SOURCE],
    };
  }
  if (detail.commodity !== null) {
    return { ...empty, commodity: FAKE_OIL_FUNDAMENTALS, sources: [EDITORIAL_SOURCE] };
  }
  if (detail.assetClass === "EQUITY" && detail.symbol === "KO") {
    return { ...empty, equity: KO_EQUITY_FUNDAMENTALS, sources: [SEC_SOURCE, SIMULATED_SOURCE] };
  }
  const pair = detail.currencyPair;
  if (pair === null) {
    return empty;
  }
  const zoneOf = (currency: string) =>
    FAKE_MACRO_INDICATORS.find((indicator) => indicator.currency === currency)?.zone ?? null;
  const zoneSheet = (currency: string) => ({
    zone: zoneOf(currency),
    currency,
    policyRate:
      FAKE_MACRO_INDICATORS.find((i) => i.currency === currency && i.kind === "POLICY_RATE") ??
      null,
    inflation:
      FAKE_MACRO_INDICATORS.find((i) => i.currency === currency && i.kind === "INFLATION") ?? null,
  });
  const base = zoneSheet(pair.baseCurrency);
  const quote = zoneSheet(pair.quoteCurrency);
  const differential = (kind: "policyRate" | "inflation") => {
    const first = base[kind];
    const second = quote[kind];
    return first === null || second === null
      ? null
      : Math.round((first.latest.value - second.latest.value) * 1e8) / 1e8;
  };
  return {
    ...empty,
    currencyPair: {
      base,
      quote,
      policyRateDifferential: differential("policyRate"),
      inflationDifferential: differential("inflation"),
    },
    sources: MACRO_SOURCES.filter((source) => source.code === "BIS_STATISTICS"),
  };
}

const CREDIT_RATINGS_SOURCE: DataSourceResponse = {
  code: "CREDIT_RATINGS",
  name: "Notations S&P Global Ratings, Moody's et Fitch",
  url: null,
  licence: "Notes publiques citées avec leur agence, leur date et leur source",
  retrievedAt: "2026-10-28T02:30:00Z",
};

const EDITORIAL_SOURCE: DataSourceResponse = {
  code: "FLOORLIGHT_EDITORIAL",
  name: "Contenu pédagogique Floorlight",
  url: null,
  licence: "Rédigé pour l'apprentissage ; chaque facteur renvoie à la publication de référence",
  retrievedAt: "2026-10-28T02:30:00Z",
};

/** Trésor US 4,25 % 2035 au prix simulé de 94,437 le 27/10/2026 (rendement du moteur). */
export const FAKE_US_BOND_FUNDAMENTALS: BondFundamentalsResponse = {
  issuerCountry: "US",
  settlement: "2026-10-27",
  yearsToMaturity: 9.0575,
  price: { value: "94.437", currency: "USD", source: "SIMULATED", at: "2026-10-27T14:00:00Z" },
  yieldToMaturity: 0.0508193461,
  officialCurve: {
    code: "US_TREASURY",
    name: "U.S. Department of the Treasury, Daily Treasury Par Yield Curve Rates",
    url: "https://home.treasury.gov/resource-center/data-chart-center/interest-rates",
    licence: "Domaine public (œuvre du gouvernement fédéral des États-Unis)",
    day: "2026-10-26",
    retrievedAt: "2026-10-27T01:02:00Z",
    creditSpreadBps: 0,
    isSpreadEstimated: false,
    creditSpreadSource: null,
    method: "taux au pair du Trésor, lus comme des taux zéro, lissés par Nelson-Siegel",
  },
  ratings: [
    ["SP_GLOBAL", "AA+", "2026-06-26", "Fortune (Bloomberg), 27/06/2026"],
    ["MOODYS", "Aa1", "2025-05-16", "Moody's Ratings"],
    ["FITCH", "AA+", "2026-08-13", "U.S. News (Reuters), 13/08/2026"],
  ].map(([agency, rating, decidedOn, sourceName]) => ({
    agency: agency as "SP_GLOBAL" | "MOODYS" | "FITCH",
    rating: String(rating),
    outlook: "STABLE" as const,
    decidedOn: String(decidedOn),
    sourceName: String(sourceName),
    sourceUrl: "https://www.moodys.com/web/en/us/about-us/usrating.html",
  })),
};

/** Deux des facteurs du pétrole WTI (migration 0008), et les stocks de l'EIA (migration 0022). */
export const FAKE_OIL_FUNDAMENTALS: CommodityFundamentalsResponse = {
  reports: [
    {
      report: "US_COMMERCIAL_CRUDE_STOCKS",
      periodEnd: "2026-10-23",
      value: "410.625",
      unit: "MILLION_BARRELS",
      previousPeriodEnd: "2026-10-16",
      previousValue: "412.517",
      source: "EIA_WPSR",
      retrievedAt: "2026-10-29T09:33:09Z",
    },
  ],
  factors: [
    {
      side: "SUPPLY",
      title: "Quotas de production de l'OPEP+",
      explanation: "Les pays de l'OPEP et leurs alliés fixent ensemble des plafonds de production.",
      priceEffect:
        "Quotas réduits : moins d'offre, prix en hausse ; quotas relevés : prix en baisse.",
      referenceName: "AIE, Oil Market Report (offre de l'OPEP+ et demande mondiale)",
      referenceUrl: "https://www.iea.org/reports/oil-market-report-october-2026",
    },
    {
      side: "STOCKS",
      title: "Stocks commerciaux américains",
      explanation: "L'EIA publie chaque mercredi les stocks de brut des États-Unis.",
      priceEffect: "Baisse inattendue des stocks : demande forte, prix en hausse.",
      referenceName: "EIA, Weekly Petroleum Status Report",
      referenceUrl: "https://www.eia.gov/petroleum/supply/weekly/",
    },
  ],
};

/**
 * Trois titres réels du 27/10/2026 (extraits des flux, voir tests/fixtures/news du moteur), et un
 * titre inventé en français, marqué comme tel.
 */
/** Un titre d'actualité, celui de Coca-Cola par défaut. */
export function fakeNewsArticle(overrides: Partial<NewsArticleResponse> = {}): NewsArticleResponse {
  return {
    title: "Coca-Cola CEO: 'We have the momentum' amid North America dip",
    link: "https://finance.yahoo.com/video/coca-cola-ceo-we-have-the-momentum",
    publishedAt: "2026-10-27T21:04:54Z",
    publisher: "Yahoo Finance",
    source: "YAHOO_FINANCE_RSS",
    attribution: "Yahoo Finance",
    language: "en",
    theme: "COMPANIES",
    symbols: ["KO"],
    zones: [],
    ...overrides,
  };
}

export const FAKE_NEWS: NewsArticleResponse[] = [
  fakeNewsArticle(),
  {
    title: "October 2026 euro area bank lending survey",
    link: "https://www.ecb.europa.eu//press/pr/date/2026/html/ecb.pr261027~506ef03145.en.html",
    publishedAt: "2026-10-27T00:00:00Z",
    publisher: "Banque centrale européenne",
    source: "ECB_RSS",
    attribution: "Banque centrale européenne",
    language: "en",
    theme: "CENTRAL_BANKS",
    symbols: [],
    zones: ["EA"],
  },
  {
    title: "Minutes of the Board's discount rate meetings",
    link: "https://www.federalreserve.gov/newsevents/pressreleases/monetary20261013a.htm",
    publishedAt: "2026-10-13T18:00:00Z",
    publisher: "Réserve fédérale",
    source: "FED_RSS",
    attribution: "Réserve fédérale",
    language: "en",
    theme: "CENTRAL_BANKS",
    symbols: [],
    zones: ["US"],
  },
  {
    title: "Exemple inventé : la Bourse de Tunis termine en hausse, le TUNINDEX gagne 0,4 %",
    link: "https://fr.allafrica.com/stories/exemple-tunindex.html",
    publishedAt: "2026-10-27T10:00:00Z",
    publisher: "AllAfrica",
    source: "ALLAFRICA_RSS",
    attribution: "AllAfrica",
    language: "fr",
    theme: "TUNISIA",
    symbols: ["TUNINDEX"],
    zones: ["TN"],
  },
];

const NEWS_SOURCES: DataSourceResponse[] = [
  {
    code: "YAHOO_FINANCE_RSS",
    name: "Yahoo Finance, titres par instrument (flux RSS)",
    url: "https://finance.yahoo.com",
    licence: "Flux RSS de Yahoo : usage non commercial, avec attribution",
    retrievedAt: "2026-10-28T03:00:00Z",
  },
];

/** Les titres qui passent les filtres demandés (instruments, source, langue), ou tous. */
export function fakeNews(parameters: URLSearchParams): NewsResponse {
  const symbols = parameters.getAll("symbol");
  const source = parameters.get("source");
  const language = parameters.get("language");
  const title = normalizeForSearch(parameters.get("title") ?? "");
  const limit = Number(parameters.get("limit") ?? "20");
  const articles = FAKE_NEWS.filter(
    (article) =>
      (symbols.length === 0 || symbols.some((symbol) => article.symbols.includes(symbol))) &&
      (source === null || article.source === source) &&
      (language === null || article.language === language) &&
      normalizeForSearch(article.title).includes(title),
  ).slice(0, limit);
  return { articles, sources: NEWS_SOURCES, lastCollectedAt: "2026-10-28T03:00:00Z" };
}

export const FAKE_NEWS_FILTERS: NewsFiltersResponse = {
  sources: [
    { code: "ALLAFRICA_RSS", name: "AllAfrica, titres de l'actualité africaine (flux RSS)" },
    { code: "ECB_RSS", name: "Banque centrale européenne, communiqués de presse (flux RSS)" },
    { code: "YAHOO_FINANCE_RSS", name: "Yahoo Finance, titres par instrument (flux RSS)" },
  ],
  languages: ["en", "fr"],
  themes: [
    "MARKETS",
    "ECONOMY",
    "COMPANIES",
    "COMMODITIES",
    "CURRENCIES",
    "CENTRAL_BANKS",
    "AFRICA",
    "TUNISIA",
  ],
};

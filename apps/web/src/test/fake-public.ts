import type { CoursesResponse } from "@/shared/lib/api/generated/core-api";
import type {
  CandlesResponse,
  InstrumentSummary,
  PublicInstrumentDetail,
  PublicInstrumentPageResponse,
  PublicInstrumentRow,
} from "@/shared/lib/api/generated/market-engine";

import { FAKE_COURSES, fakeLesson } from "./fake-academy";
import type { FakeHandler } from "./fake-api";
import { FAKE_PUBLIC_NEWS } from "./fake-home";
import {
  AIRBUS_DAILY_CANDLES,
  FAKE_INSTRUMENTS,
  fakeInstrumentDetail,
  SIMULATED_SOURCE,
} from "./fake-market";
import { jsonResponse } from "./render";

/** La raison que le serveur donne pour un cours réservé (ADR-029 D3). */
export const RESERVED_REASON =
  "Ce cours vient d'un fournisseur dont les conditions réservent l'affichage aux inscrits.";

/** Une obligation dont le prix est calculé sur la courbe officielle : affichable à un visiteur. */
export const FAKE_BOND: InstrumentSummary = {
  symbol: "UST-2031",
  name: "Bon du Trésor américain 2031",
  assetClass: "BOND",
  marketCode: "OTC_BONDS",
  currency: "USD",
  tickSize: "0.01",
  lotSize: "1",
  isTradable: true,
  quoteProvider: "OFFICIAL_CURVE",
  quoteDelayMinutes: null,
  sector: null,
  sectorLabel: null,
  isFeatured: false,
};

const BOND_QUOTE = {
  price: "98.40",
  previousClose: "98.00",
  quotedAt: "2026-10-27T14:00:00Z",
  source: "COMPUTED_FROM_CURVE" as const,
};

/** Le catalogue d'un visiteur : les actions et devises de Yahoo réservées, l'obligation calculée. */
export const FAKE_PUBLIC_ROWS: PublicInstrumentRow[] = [
  ...FAKE_INSTRUMENTS.map((instrument) => ({ instrument, quote: null, isQuoteReserved: true })),
  { instrument: FAKE_BOND, quote: BOND_QUOTE, isQuoteReserved: false },
];

/** Une page du catalogue public : recherche dans le symbole et le nom, classe d'actifs, pages. */
export function fakePublicPage(
  rows: PublicInstrumentRow[],
  params: URLSearchParams,
): PublicInstrumentPageResponse {
  const page = Number(params.get("page") ?? "0");
  const size = Number(params.get("size") ?? "25");
  const needle = (params.get("query") ?? "").trim().toLowerCase();
  const assetClass = params.get("assetClass");
  const found = rows.filter(({ instrument }) =>
    `${instrument.symbol} ${instrument.name}`.toLowerCase().includes(needle),
  );
  const accepted = found.filter(
    ({ instrument }) => assetClass === null || instrument.assetClass === assetClass,
  );
  const classes = [...new Set(found.map(({ instrument }) => instrument.assetClass))];
  return {
    items: accepted.slice(page * size, (page + 1) * size),
    page,
    size,
    totalCount: accepted.length,
    facets: {
      assetClasses: classes.map((value) => ({
        value,
        count: found.filter(({ instrument }) => instrument.assetClass === value).length,
      })),
      markets: [],
      sectors: [],
      currencies: [],
      tradableNow: 1,
      dayMoves: [],
      priceNatures: [],
    },
    reservedReason: RESERVED_REASON,
  };
}

/** La fiche publique de Coca-Cola : cours réservé, sans prix de départ ni bougies. */
export function fakeReservedDetail(): PublicInstrumentDetail {
  return {
    ...fakeInstrumentDetail({
      symbol: "KO",
      name: "Coca-Cola",
      assetClass: "EQUITY",
      marketCode: "NYSE",
      quoteProvider: "YAHOO_FINANCE",
    }),
    referencePrice: null,
    quote: null,
    isQuoteReserved: true,
    reservedReason: RESERVED_REASON,
  };
}

/** La fiche publique de l'obligation : son prix calculé, la variation du jour, un an de séances. */
export function fakeDisplayableDetail(): PublicInstrumentDetail {
  return {
    ...fakeInstrumentDetail({
      ...FAKE_BOND,
      description: "Une émission type du Trésor américain, à échéance 2031.",
    }),
    quote: BOND_QUOTE,
    isQuoteReserved: false,
    reservedReason: null,
  };
}

export const BOND_CANDLES: CandlesResponse = {
  symbol: FAKE_BOND.symbol,
  timeframe: "D1",
  candles: AIRBUS_DAILY_CANDLES,
  sources: [SIMULATED_SOURCE],
};

/** Les lectures publiques d'ADR-029 : catalogue, fiches, bougies, titres d'un instrument, Académie. */
export function publicReadHandlers(
  overrides: Record<string, FakeHandler> = {},
): Record<string, FakeHandler> {
  return {
    "GET /api/v1/market/public/instruments/page": (_init, url) =>
      jsonResponse(200, fakePublicPage(FAKE_PUBLIC_ROWS, url.searchParams)),
    "GET /api/v1/market/public/instruments/KO": () => jsonResponse(200, fakeReservedDetail()),
    "GET /api/v1/market/public/instruments/UST-2031": () =>
      jsonResponse(200, fakeDisplayableDetail()),
    "GET /api/v1/market/public/instruments/UST-2031/candles": () => jsonResponse(200, BOND_CANDLES),
    "GET /api/v1/market/public/instruments/NOPE": () =>
      jsonResponse(404, {
        status: 404,
        code: "INSTRUMENT_NOT_FOUND",
        detail: "Aucun instrument « NOPE » dans le catalogue.",
      }),
    "GET /api/v1/market/public/news": () => jsonResponse(200, FAKE_PUBLIC_NEWS),
    "GET /api/v1/public/academy": () => jsonResponse(200, FAKE_COURSES satisfies CoursesResponse),
    // La leçon d'exemple d'un visiteur : la première du premier parcours (EXT-97)
    "GET /api/v1/public/academy/sample-lesson": () =>
      jsonResponse(200, fakeLesson("la-salle-de-marche")),
    ...overrides,
  };
}

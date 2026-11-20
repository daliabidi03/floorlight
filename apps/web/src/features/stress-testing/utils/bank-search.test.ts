import { afterEach, describe, expect, it, vi } from "vitest";

import type { BankSummaryResponse } from "@/shared/lib/api/generated/risk-lab";

import {
  bankLetters,
  defaultBanks,
  EUROPE,
  filterBanks,
  NO_FILTERS,
  orderBanks,
  readRecentBanks,
  rememberBanks,
  sizeTiers,
} from "./bank-search";

function bank(overrides: Partial<BankSummaryResponse>): BankSummaryResponse {
  return {
    code: "TN-BIAT",
    name: "BIAT",
    bankType: "CONVENTIONAL",
    origin: "REPORTED",
    totalAssets: 24_000,
    baseYear: 2024,
    indicators: [],
    isListed: true,
    country: "TN",
    currency: "TND",
    authority: "CMF",
    sourceUrl: "https://www.cmf.tn/",
    solvencyOrigin: "REPORTED",
    ...overrides,
  };
}

const BIAT = bank({});
const WIFAK = bank({
  code: "TN-WIFAK",
  name: "Wifak Bank",
  bankType: "ISLAMIC",
  totalAssets: 1_900,
});
const ATB = bank({ code: "TN-ATB", name: "ATB", totalAssets: 8_000, solvencyOrigin: "ESTIMATED" });
const SECTOR = bank({
  code: "CONVENTIONAL-SECTOR",
  name: "Banques conventionnelles tunisiennes (19)",
  authority: "BCT",
  isListed: false,
  totalAssets: 150_000,
});
const ISLAMIC_SECTOR = bank({
  code: "ISLAMIC-SECTOR",
  name: "Banques islamiques tunisiennes (3)",
  bankType: "ISLAMIC",
  authority: "BCT",
  totalAssets: 11_000,
});
const BNP = bank({
  code: "EBA-R0MUWSFPU8MPRO8K5P83",
  name: "BNP Paribas S.A.",
  country: "FR",
  currency: "EUR",
  authority: "EBA",
  totalAssets: 2_000_000,
});
const ALL = [BIAT, WIFAK, ATB, SECTOR, ISLAMIC_SECTOR, BNP];

describe("panneau de recherche des banques (EXT-182)", () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("trouve une banque par son nom, sans tenir compte des accents ni des majuscules", () => {
    const tiers = sizeTiers(ALL);

    expect(filterBanks(ALL, { ...NO_FILTERS, query: "wifak" }, tiers)).toEqual([WIFAK]);
    expect(filterBanks(ALL, { ...NO_FILTERS, query: "paribas bnp" }, tiers)).toEqual([BNP]);
  });

  it("filtre par zone, type, source et taille", () => {
    const tiers = sizeTiers(ALL);

    expect(filterBanks(ALL, { ...NO_FILTERS, zone: EUROPE }, tiers)).toEqual([BNP]);
    expect(filterBanks(ALL, { ...NO_FILTERS, zone: "TN", type: "ISLAMIC" }, tiers)).toEqual([
      WIFAK,
      ISLAMIC_SECTOR,
    ]);
    expect(filterBanks(ALL, { ...NO_FILTERS, authority: "BCT" }, tiers)).toEqual([
      SECTOR,
      ISLAMIC_SECTOR,
    ]);
    // La taille se lit dans la devise de la banque : la plus grande en dinars, seule en euros
    expect(tiers.get("CONVENTIONAL-SECTOR")).toBe("LARGE");
    expect(tiers.get("TN-WIFAK")).toBe("SMALL");
    expect(tiers.get(BNP.code)).toBe("LARGE");
  });

  it("propose d'abord les dernières banques utilisées, puis la Tunisie, puis les plus grandes", () => {
    expect(orderBanks([BNP, WIFAK, BIAT], ["TN-WIFAK"]).map((item) => item.code)).toEqual([
      "TN-WIFAK",
      "TN-BIAT",
      BNP.code,
    ]);
  });

  it("coche une vraie banque conventionnelle et une islamique pour l'analyste, les groupes de la BCT pour l'administrateur", () => {
    expect(defaultBanks(["ANALYST"], ALL)).toEqual(["TN-BIAT", "TN-WIFAK"]);
    expect(defaultBanks(["ADMIN"], ALL)).toEqual(["CONVENTIONAL-SECTOR", "ISLAMIC-SECTOR"]);
    // Sans les banques du rôle : la première conventionnelle et la première islamique, jamais fictive
    const fictive = bank({ code: "ISLAMIC-A", bankType: "ISLAMIC", origin: "SYNTHETIC" });
    expect(defaultBanks(["ANALYST"], [fictive, SECTOR, ISLAMIC_SECTOR])).toEqual([
      "CONVENTIONAL-SECTOR",
      "ISLAMIC-SECTOR",
    ]);
  });

  it("garde les banques lancées en tête, sans doublon, et se passe d'un stockage refusé", () => {
    rememberBanks(["TN-BIAT"]);
    rememberBanks(["TN-WIFAK", "TN-BIAT"]);
    expect(readRecentBanks()).toEqual(["TN-WIFAK", "TN-BIAT"]);

    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("refusé");
    });
    expect(readRecentBanks()).toEqual([]);
  });

  it("écrit les initiales d'une banque, jamais un logo", () => {
    expect(bankLetters("Wifak Bank")).toBe("WB");
    expect(bankLetters("BIAT")).toBe("BI");
    expect(bankLetters("Banques islamiques tunisiennes (3)")).toBe("BI");
  });
});

import { describe, expect, it } from "vitest";

import type { RegisteredPlaceResponse } from "@/shared/lib/api/generated/market-engine";

import {
  componentsText,
  countryName,
  filterPlaces,
  indexQuoteText,
  matchesPlace,
} from "./place-registry";

const PARIS: RegisteredPlaceResponse = {
  mic: "XPAR",
  name: "Euronext Paris",
  isoName: "EURONEXT - EURONEXT PARIS",
  countryCode: "FR",
  city: "Paris",
  timezone: "Europe/Paris",
  website: "https://www.euronext.com",
  isWfeMember: false,
  marketCode: "EURONEXT_PARIS",
  sessionState: "OPEN",
  nextChangeAt: "2026-11-09T16:30:00Z",
  indexName: "CAC 40",
  indexSymbol: "CAC40",
  components: "IMPORTED",
  componentCount: 40,
};
const AMMAN: RegisteredPlaceResponse = {
  ...PARIS,
  mic: "XAMM",
  name: "Amman Stock Exchange",
  countryCode: "JO",
  city: "Amman",
  isWfeMember: true,
  marketCode: null,
  sessionState: null,
  nextChangeAt: null,
  indexName: "ASE General",
  indexSymbol: null,
  components: "NO_FREE_LIST",
  componentCount: 0,
};

describe("registre des places (EXT-24, EXT-25)", () => {
  it("nomme un pays en français", () => {
    expect(countryName("JO")).toBe("Jordanie");
  });

  it("trouve une place par son pays, sa ville, son code ou son indice, sans accents", () => {
    expect(matchesPlace(PARIS, "france")).toBe(true);
    expect(matchesPlace(AMMAN, "jordanie")).toBe(true);
    expect(matchesPlace(PARIS, "xpar")).toBe(true);
    expect(matchesPlace(PARIS, "cac")).toBe(true);
    expect(matchesPlace(PARIS, "tokyo")).toBe(false);
  });

  it("une place sans horaires n'est jamais dite ouverte", () => {
    const open = filterPlaces([PARIS, AMMAN], { text: "", isOpenNow: true, isWfeMember: false });

    expect(open.map((place) => place.mic)).toEqual(["XPAR"]);
  });

  it("garde les membres de la fédération mondiale", () => {
    const members = filterPlaces([PARIS, AMMAN], { text: "", isOpenNow: false, isWfeMember: true });

    expect(members.map((place) => place.mic)).toEqual(["XAMM"]);
  });

  it("dit ce qu'il sait des composants, et pourquoi il n'en a pas", () => {
    expect(componentsText(PARIS)).toMatch(/40 composants/);
    expect(componentsText(AMMAN)).toMatch(/aucune liste officielle gratuite/);
    expect(componentsText({ ...AMMAN, components: "NO_MAIN_INDEX" })).toMatch(/ne retient pas/);
  });

  it("dit pourquoi un indice n'a pas de cours", () => {
    expect(indexQuoteText(PARIS)).toBeNull();
    expect(indexQuoteText(AMMAN)).toMatch(/aucune source gratuite/);
  });
});

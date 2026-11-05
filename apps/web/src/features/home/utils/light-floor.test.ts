import { describe, expect, it } from "vitest";

import type { PublicPlaceResponse } from "@/shared/lib/api/generated/market-engine";

import {
  FLOOR_ROWS,
  floorPlanOf,
  floorSummaryOf,
  projectOnFloor,
  tileAt,
  tileCorners,
} from "./light-floor";

const VIEW = { width: 1000, height: 300, nearWidth: 1400 };

function place(
  code: string,
  longitude: number | null,
  sessionState: PublicPlaceResponse["sessionState"],
  equities: number,
): PublicPlaceResponse {
  return {
    code,
    name: code,
    city: null,
    latitude: null,
    longitude,
    timezone: "UTC",
    sessionState,
    nextChangeAt: "2026-11-05T16:30:00Z",
    nextSessionState: "CLOSED",
    referenceSymbol: null,
    referenceName: null,
    instruments: [{ assetClass: "EQUITY", instruments: equities }],
    officialOrigin: null,
  };
}

const PLACES = [
  place("TOKYO", 139.7, "CLOSED", 30),
  place("FOREX", null, "OPEN", 44),
  place("NEW_YORK", -74, "OPEN", 345),
  place("PARIS", 2.3, "PRE_OPEN", 39),
];

describe("floorPlanOf", () => {
  it("donne une dalle par instrument, de l'ouest à l'est, les marchés sans lieu à la fin", () => {
    const { tiles } = floorPlanOf(PLACES);

    expect(tiles).toHaveLength(458);
    expect(tiles[0]?.placeCode).toBe("NEW_YORK");
    expect(tiles[345]?.placeCode).toBe("PARIS");
    expect(tiles[384]?.placeCode).toBe("TOKYO");
    expect(tiles[414]?.placeCode).toBe("FOREX");
  });

  it("remplit le plancher colonne par colonne, sans trou entre deux places", () => {
    const { tiles, columns } = floorPlanOf(PLACES);

    expect(columns).toBe(Math.ceil(458 / FLOOR_ROWS));
    expect(tiles[FLOOR_ROWS]).toMatchObject({ column: 1, row: 0 });
  });

  it("garde l'état de séance de la place de chaque dalle", () => {
    const { tiles } = floorPlanOf(PLACES);

    expect(tiles.filter((tile) => tile.state === "OPEN")).toHaveLength(389);
  });

  it("reste vide sans place", () => {
    expect(floorPlanOf([])).toEqual({ tiles: [], columns: 0 });
  });
});

describe("projectOnFloor", () => {
  it("pose le bord proche en bas et le fond de la salle en haut du cadre", () => {
    expect(projectOnFloor(0.5, 0, VIEW)).toEqual({ x: 500, y: 300 });
    expect(projectOnFloor(0.5, 1, VIEW).y).toBeCloseTo(0);
  });

  it("resserre le plancher vers le fond : un quart de largeur à une perspective de 3", () => {
    const near = projectOnFloor(1, 0, VIEW).x - projectOnFloor(0, 0, VIEW).x;
    const far = projectOnFloor(1, 1, VIEW).x - projectOnFloor(0, 1, VIEW).x;

    expect(far / near).toBeCloseTo(0.25);
  });
});

describe("tileAt", () => {
  it("retrouve la dalle sous un point : l'inverse de la projection", () => {
    const plan = floorPlanOf(PLACES);
    const tile = plan.tiles[200];
    expect(tile).toBeDefined();
    if (tile === undefined) {
      return;
    }
    const corners = tileCorners(tile, plan.columns, VIEW);
    const middle = {
      x: corners.reduce((sum, corner) => sum + corner.x, 0) / corners.length,
      y: corners.reduce((sum, corner) => sum + corner.y, 0) / corners.length,
    };

    expect(tileAt(middle, plan, VIEW)).toBe(tile);
  });

  it("ne trouve rien hors du plancher", () => {
    expect(tileAt({ x: 500, y: 999 }, floorPlanOf(PLACES), VIEW)).toBeNull();
    expect(tileAt({ x: -4000, y: 250 }, floorPlanOf(PLACES), VIEW)).toBeNull();
  });
});

describe("floorSummaryOf", () => {
  it("compte les instruments allumés : seulement les places ouvertes", () => {
    expect(floorSummaryOf(PLACES)).toEqual({
      lit: 389,
      total: 458,
      openPlaces: 2,
      placeCount: 4,
    });
  });
});

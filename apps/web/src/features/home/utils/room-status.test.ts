import { describe, expect, it } from "vitest";

import { fakePublicPlaces } from "@/test/fake-market";

import { roomStatusOf } from "./room-status";

describe("l'état de la salle sous la planète", () => {
  it("compte les places ouvertes et annonce le tout prochain changement, dans n'importe quelle place", () => {
    const status = roomStatusOf(fakePublicPlaces().places);

    expect(status.openCount).toBe(2);
    expect(status.placeCount).toBe(3);
    // New York ferme à 20:00 UTC le 27/10, avant Paris (28/10) et le marché des changes (30/10)
    expect(status.next).toEqual({
      placeName: "New York",
      becomes: "CLOSED",
      at: "2026-10-27T20:00:00Z",
    });
  });

  it("sans place connue, rien n'est annoncé", () => {
    expect(roomStatusOf([])).toEqual({ openCount: 0, placeCount: 0, next: null });
  });
});

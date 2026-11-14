import { describe, expect, it } from "vitest";

import { splitEvents } from "./http-client";

describe("le découpage d'un flux d'événements (EXT-117)", () => {
  it("rend les événements complets et garde le morceau inachevé pour la suite", () => {
    const { events, rest } = splitEvents(
      'event:progress\ndata:{"stage":"SEARCHING","readings":[]}\n\nevent:answer\ndata:{"kind":',
    );

    expect(events).toEqual([{ name: "progress", data: { stage: "SEARCHING", readings: [] } }]);
    expect(rest).toBe('event:answer\ndata:{"kind":');
    expect(splitEvents(`${rest}"ANSWER"}\n\n`).events).toEqual([
      { name: "answer", data: { kind: "ANSWER" } },
    ]);
  });

  it("lit les fins de ligne Windows et un espace après « data: »", () => {
    expect(splitEvents('event: problem\r\ndata: {"code":"X"}\r\n\r\n').events).toEqual([
      { name: "problem", data: { code: "X" } },
    ]);
  });
});

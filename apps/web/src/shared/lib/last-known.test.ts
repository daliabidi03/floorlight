import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useLastKnown } from "./last-known";

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("dernières valeurs connues (EXT-92)", () => {
  it("garde la réponse fraîche, puis la rend avec sa date quand il n'y en a plus", () => {
    const first = renderHook(() => useLastKnown("resume", { indice: 9090 }));
    expect(first.result.current).toEqual({
      value: { indice: 9090 },
      receivedAt: null,
      isLastKnown: false,
    });
    first.unmount();

    // Une visite suivante, sans réponse de l'API : la dernière valeur, jamais une section vide
    const next = renderHook(() => useLastKnown<{ indice: number }>("resume", null));
    expect(next.result.current.value).toEqual({ indice: 9090 });
    expect(next.result.current.isLastKnown).toBe(true);
    expect(next.result.current.receivedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("sans rien de connu, ne rend rien", () => {
    const { result } = renderHook(() => useLastKnown("economie", null));
    expect(result.current).toEqual({ value: null, receivedAt: null, isLastKnown: false });
  });

  it("marche sans stockage du navigateur (navigation privée)", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("refusé", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("refusé", "SecurityError");
    });
    const { result } = renderHook(() => useLastKnown("resume", { indice: 1 }));
    expect(result.current.value).toEqual({ indice: 1 });
  });
});

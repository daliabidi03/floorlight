import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { useTokenFromLink } from "./useTokenFromLink";

describe("jeton d'un lien reçu par e-mail", () => {
  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("lit le jeton placé après # puis le retire de la barre d'adresse", () => {
    window.history.replaceState(null, "", "/verify-email#token=abc_123-XYZ");

    const { result } = renderHook(() => useTokenFromLink());

    expect(result.current).toBe("abc_123-XYZ");
    expect(window.location.hash).toBe("");
    expect(window.location.pathname).toBe("/verify-email");
  });

  it("renvoie null si le lien n'a pas de jeton", () => {
    window.history.replaceState(null, "", "/reset-password");

    const { result } = renderHook(() => useTokenFromLink());

    expect(result.current).toBeNull();
  });
});

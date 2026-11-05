import { describe, expect, it } from "vitest";

import { diagramVariantLabel } from "./lesson-content-form";

describe("variantes de schéma", () => {
  it("les nomme en français, jamais par leur code", () => {
    expect(diagramVariantLabel("BUY")).toBe("Achat");
    expect(diagramVariantLabel("BULL_CALL_SPREAD")).toBe("Écart haussier (bull call spread)");
    expect(diagramVariantLabel("VARIANTE_FUTURE")).toBe("VARIANTE_FUTURE");
  });
});

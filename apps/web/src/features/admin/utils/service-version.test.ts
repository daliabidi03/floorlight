import { describe, expect, it } from "vitest";

import { serviceVersionText } from "./service-version";

describe("version d'un service (EXT-242, R-22)", () => {
  it("dit la version du projet et le commit construit", () => {
    expect(serviceVersionText("0.1.0+f0221a8")).toBe("0.1.0 · commit f0221a8");
  });

  it("signale une image construite avec des changements non commités", () => {
    expect(serviceVersionText("0.1.0+f0221a8.modifie")).toBe("0.1.0 · commit f0221a8 modifié");
  });

  it("laisse une version sans commit telle quelle", () => {
    expect(serviceVersionText("0.1.0")).toBe("0.1.0");
  });
});

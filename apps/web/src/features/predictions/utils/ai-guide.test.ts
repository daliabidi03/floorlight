import { describe, expect, it } from "vitest";

import { thresholdText } from "./ai-guide";

describe("thresholdText (EXT-73)", () => {
  it("écrit chaque réglage avec son unité, à la française", () => {
    expect(thresholdText(50, "SESSIONS")).toBe("50 séances");
    expect(thresholdText(1.25, "RATIO")).toBe("× 1,25");
    expect(thresholdText(0.01, "SHARE")).toBe("1 %");
    expect(thresholdText(3, "STANDARD_DEVIATIONS")).toBe("3 écarts types");
    expect(thresholdText(100, "TREES")).toBe("100 arbres");
  });
});

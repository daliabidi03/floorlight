import { globalConfig } from "zod/v4/core";
import { z } from "zod";
import { describe, expect, it, vi } from "vitest";

import "./zod-config";

describe("zod sous une politique de sécurité stricte (AUD-35)", () => {
  it("ne teste jamais new Function, et valide toujours", () => {
    const probe = vi.spyOn(globalThis, "Function");

    const parsed = z.object({ name: z.string().min(1) }).safeParse({ name: "Principal" });

    expect(globalConfig.jitless).toBe(true);
    expect(parsed.success).toBe(true);
    expect(probe).not.toHaveBeenCalled();
    probe.mockRestore();
  });
});

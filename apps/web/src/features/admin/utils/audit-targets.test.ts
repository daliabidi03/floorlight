import { describe, expect, it } from "vitest";

import { auditTargetIdLabel, auditTargetLabel } from "./audit-targets";

describe("cibles du journal d'audit", () => {
  it("nomme en français l'aperçu d'un rôle, jamais par son code (EXT-127)", () => {
    expect(`${auditTargetLabel("ROLE")} ${auditTargetIdLabel("ROLE", "ANALYST")}`).toBe(
      "Rôle Analyste",
    );
  });

  it("garde tel quel l'identifiant des autres cibles", () => {
    expect(auditTargetIdLabel("ORDER", "6472dee5")).toBe("6472dee5");
    expect(auditTargetIdLabel("ROLE", null)).toBe("");
  });
});

import { describe, expect, it } from "vitest";

import { dashboardRoleOf, firstNameOf } from "./dashboard-role";

describe("le tableau de bord de chaque rôle (EXT-125)", () => {
  it("prend le rôle le plus large", () => {
    expect(dashboardRoleOf(["TRADER"])).toBe("TRADER");
    expect(dashboardRoleOf(["ANALYST", "TRADER"])).toBe("ANALYST");
    expect(dashboardRoleOf(["INSTRUCTOR"])).toBe("INSTRUCTOR");
    expect(dashboardRoleOf(["TRADER", "ADMIN"])).toBe("ADMIN");
    expect(dashboardRoleOf([])).toBe("TRADER");
  });

  it("dit bonjour au prénom, sans la note entre parenthèses", () => {
    expect(firstNameOf("Amira Ben Salah")).toBe("Amira");
    expect(firstNameOf("Admin (démo)")).toBe("Admin");
    expect(firstNameOf("  Yassine  ")).toBe("Yassine");
  });
});

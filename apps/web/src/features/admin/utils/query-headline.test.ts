import { describe, expect, it } from "vitest";

import { queryHeadline } from "./query-headline";

describe("ligne courte d'une requête lente (EXT-242, R-22)", () => {
  it("donne le verbe et la première table", () => {
    expect(queryHeadline("select id, status from orders where user_id = $1")).toBe(
      "SELECT · orders",
    );
    expect(queryHeadline('INSERT INTO "core"."audit_logs" (id) VALUES ($1)')).toBe(
      "INSERT · core.audit_logs",
    );
    expect(queryHeadline("UPDATE portfolios SET cash = $1")).toBe("UPDATE · portfolios");
  });

  it("garde le verbe seul quand aucune table n'est nommée", () => {
    expect(queryHeadline("COMMIT")).toBe("COMMIT");
    expect(queryHeadline("   ")).toBe("Requête");
  });
});

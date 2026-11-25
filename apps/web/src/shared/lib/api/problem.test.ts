import { describe, expect, it } from "vitest";

import { ApiError } from "./http-client";
import { toProblem } from "./problem";

describe("une erreur sans explication du serveur se lit en français simple (EXT-241, V-17)", () => {
  it("dit la cause sans code HTTP : délai, indisponibilité, trop de demandes", () => {
    const detail = (status: number) => toProblem(new ApiError(status, null, "corr-1")).detail;

    expect(detail(504)).toBe(
      "Le service a mis trop de temps à répondre. Réessayez dans un instant.",
    );
    expect(detail(503)).toBe(
      "Le service est momentanément indisponible. Réessayez dans un instant.",
    );
    expect(detail(502)).toBe(
      "Le service est momentanément indisponible. Réessayez dans un instant.",
    );
    expect(detail(429)).toBe(
      "Trop de demandes à la fois. Patientez quelques secondes, puis réessayez.",
    );
    expect(detail(500)).toBe("Une erreur est survenue de notre côté. Réessayez dans un instant.");
    for (const status of [400, 404, 500, 502, 503, 504]) {
      expect(detail(status)).not.toMatch(/code|\d{3}/);
    }
  });

  it("garde l'explication du serveur quand il en donne une", () => {
    const problem = toProblem(
      new ApiError(422, { detail: "Quantité trop grande.", code: "QUANTITY" }, null),
    );

    expect(problem.detail).toBe("Quantité trop grande.");
  });
});

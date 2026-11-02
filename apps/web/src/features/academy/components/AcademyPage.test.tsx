import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { academyHandlers } from "@/test/fake-academy";
import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });

function openAcademy(handlers = academyHandlers()) {
  const fetchSpy = stubPlatform({ ...sessionHandlers(TRADER), ...handlers });
  return { fetchSpy, rendered: renderAppAt("/academy") };
}

describe("Académie (FOR-01, FOR-02)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("présente les trois parcours, leurs leçons dans l'ordre, chacune un lien", async () => {
    openAcademy();

    expect(await screen.findByRole("heading", { level: 1, name: "Académie" })).toBeVisible();
    const beginner = await screen.findByRole("list", { name: "Leçons du parcours Débutant" });
    expect(within(beginner).getAllByRole("listitem")).toHaveLength(8);
    expect(
      within(beginner).getByRole("link", { name: "Ce qui se passe sur un marché" }),
    ).toHaveAttribute("href", "/academy/lessons/la-salle-de-marche");
    for (const course of ["Intermédiaire", "Avancé"]) {
      const lessons = screen.getByRole("list", { name: `Leçons du parcours ${course}` });
      expect(within(lessons).getAllByRole("listitem").length).toBeGreaterThanOrEqual(6);
    }
  });

  it("donne un accès direct aux quatre fiches des classes d'actifs", async () => {
    openAcademy();

    const sheets = await screen.findByRole("region", { name: "Fiches des classes d'actifs" });
    const links = within(sheets).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/academy/lessons/fiche-actions",
      "/academy/lessons/fiche-obligations",
      "/academy/lessons/fiche-matieres-premieres",
      "/academy/lessons/fiche-devises",
    ]);
    expect(within(sheets).getByText("Obligations")).toBeVisible();
  });

  it("dit que la plateforme ne répond pas et propose de réessayer", async () => {
    const { fetchSpy } = openAcademy({
      "GET /api/v1/courses": () =>
        jsonResponse(503, {
          status: 503,
          code: "UNAVAILABLE",
          detail: "La plateforme ne répond pas.",
        }),
    });

    await userEvent.click(await screen.findByRole("button", { name: /Réessayer/ }));

    const calls = fetchSpy.mock.calls.filter(([url]) => url.endsWith("/api/v1/courses"));
    expect(calls.length).toBeGreaterThanOrEqual(2);
  });

  it("dit quand aucun parcours n'est encore publié", async () => {
    openAcademy({ "GET /api/v1/courses": () => jsonResponse(200, { courses: [] }) });

    expect(await screen.findByText("Aucun parcours pour l'instant")).toBeVisible();
  });
});

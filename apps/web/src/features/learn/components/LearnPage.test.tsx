import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ANONYMOUS_HANDLERS, stubPlatform } from "@/test/fake-api";
import { homeHandlers } from "@/test/fake-home";
import { publicReadHandlers } from "@/test/fake-public";
import { jsonResponse, renderAppAt } from "@/test/render";

function normalized(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ");
}

describe("Apprendre, ouvert à tous (ADR-029 D1, D2)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("présente les trois parcours de l'Académie, leurs leçons et leur durée, sans leur contenu", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers(), ...publicReadHandlers() });
    await renderAppAt("/learn");

    expect(
      screen.getByRole("heading", { level: 1, name: "Apprendre la finance" }),
    ).toBeInTheDocument();
    const beginner = await screen.findByRole("article", { name: "Débutant" });
    expect(normalized(beginner.textContent)).toContain("8 leçons, environ 55 minutes");
    expect(within(beginner).getByText("Ce qui se passe sur un marché")).toBeInTheDocument();
    expect(within(beginner).getByText("et 4 autres")).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(3);
    expect(
      within(screen.getByRole("main")).getByRole("link", { name: "Commencer gratuitement" }),
    ).toHaveAttribute("href", "/register");
  });

  it("le glossaire se parcourt, se filtre par rubrique et se cherche", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers(), ...publicReadHandlers() });
    await renderAppAt("/learn");

    const glossary = await screen.findByRole("region", { name: "Le glossaire" });
    // Les douze premiers termes, puis la suite à la demande
    expect(await within(glossary).findByText("Achat-conservation")).toBeInTheDocument();
    expect(within(glossary).getAllByRole("term")).toHaveLength(12);
    await userEvent.click(
      within(glossary).getByRole("button", { name: /^Voir les \d+ autres termes$/ }),
    );
    expect(within(glossary).getAllByRole("term").length).toBeGreaterThan(12);

    await userEvent.click(within(glossary).getByRole("radio", { name: /Matières premières/ }));
    expect(within(glossary).getAllByRole("term")).toHaveLength(2);

    await userEvent.click(within(glossary).getByRole("radio", { name: /Toutes/ }));
    await userEvent.type(
      within(glossary).getByRole("searchbox", { name: "Chercher un terme" }),
      "zzzz",
    );
    expect(within(glossary).getByText("Aucun terme ne correspond")).toBeInTheDocument();
  });

  it("des parcours illisibles le disent ; le glossaire reste", async () => {
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      ...homeHandlers(),
      ...publicReadHandlers({
        "GET /api/v1/public/academy": () =>
          jsonResponse(503, { status: 503, code: "UNAVAILABLE", detail: "core-api indisponible" }),
      }),
    });
    await renderAppAt("/learn");

    expect(await screen.findByText("Les parcours n'ont pas pu être lus.")).toBeInTheDocument();
    expect(
      await within(screen.getByRole("region", { name: "Le glossaire" })).findByText(
        "Achat-conservation",
      ),
    ).toBeInTheDocument();
  });
});

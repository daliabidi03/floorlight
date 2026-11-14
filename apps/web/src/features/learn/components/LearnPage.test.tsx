import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ANONYMOUS_HANDLERS, stubPlatform } from "@/test/fake-api";
import { fakeLesson } from "@/test/fake-academy";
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
    expect(normalized(beginner.textContent)).toContain("8 leçons · 55 min");
    expect(within(beginner).getByText("Ce qui se passe sur un marché")).toBeInTheDocument();
    expect(within(beginner).getByText("et 5 autres")).toBeInTheDocument();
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

  it("propose une vraie leçon à lire sans compte, puis l'inscription (EXT-97)", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers(), ...publicReadHandlers() });
    await renderAppAt("/learn");

    const sample = await screen.findByRole("region", { name: "Une leçon, sans compte" });
    const link = await within(sample).findByRole("link", { name: /Lire la leçon/ });
    expect(link).toHaveAttribute("href", "/learn/lecon-exemple");
    const signUp = screen.getByRole("region", { name: "Votre progression, leçon par leçon" });
    expect(within(signUp).getByRole("link", { name: "Commencer gratuitement" })).toHaveAttribute(
      "href",
      "/register",
    );

    await userEvent.click(link);
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: fakeLesson("la-salle-de-marche").title,
      }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("main")).getByRole("link", { name: "Commencer gratuitement" }),
    ).toHaveAttribute("href", "/register");
    // Ni quiz ni progression sans compte
    expect(screen.queryByRole("region", { name: /Quiz/ })).not.toBeInTheDocument();
  });
});

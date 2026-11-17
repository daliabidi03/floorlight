import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import {
  FAKE_MACRO_RESPONSE,
  FAKE_TUNISIA_INDICATORS,
  marketHandlers,
  TUNISIA_SOURCES,
} from "@/test/fake-market";
import { readHint } from "@/test/hints";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const MACRO_ROUTE = "GET /api/v1/market/macro-indicators";
const TABLE_NAME = "Derniers chiffres macroéconomiques par zone";

function normalizeSpaces(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ");
}

describe("Indicateurs macroéconomiques sur la page Marchés (UI-06)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("affiche chaque zone avec ses 4 indicateurs, la tendance et la période", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets#economie");

    const table = await screen.findByRole("table", { name: TABLE_NAME });
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((header) => header.textContent);
    expect(headers).toEqual([
      "Zone",
      "Taux directeur",
      "Inflation sur un an",
      "Chômage",
      "Croissance du PIB sur un an",
    ]);
    const unitedStates = within(table).getByRole("rowheader", { name: /États-Unis/ });
    const usRow = normalizeSpaces(unitedStates.closest("tr")?.textContent ?? null);
    expect(usRow).toContain("USD");
    expect(usRow).toContain("3,875 %+0,25 pt par rapport à août 2026Publié pour sept. 2026");
    const swiss = within(table)
      .getByRole("rowheader", { name: /Suisse/ })
      .closest("tr");
    // Chômage suisse : 5,066 % → 5,032 %, un écart qui s'affiche 0,0 point ; chiffre trimestriel
    expect(normalizeSpaces(swiss?.textContent ?? null)).toContain("5,0 %0,0 pt");
    expect(normalizeSpaces(swiss?.textContent ?? null)).toContain("T2 2026");
    const card = screen.getByRole("region", { name: "Indicateurs macroéconomiques" });
    expect(within(card).getByText("Statistique officielle")).toBeInTheDocument();
  });

  it("résume les décisions de taux et cite les sources avec leur date", async () => {
    const user = userEvent.setup();
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets#economie");

    await screen.findByRole("table", { name: TABLE_NAME });

    // La première proposition reste visible, la phrase entière est derrière ⓘ (EXT-87)
    const takeaway = screen.getByText(/banques centrales sur 5/).closest("p");
    expect(normalizeSpaces(takeaway?.textContent ?? null)).toBe(
      "À retenir : En septembre 2026, 3 banques centrales sur 5 ont relevé leur taux directeur.",
    );
    const card = screen.getByRole("region", { name: "Indicateurs macroéconomiques" });
    expect(await readHint(user, card, "À retenir")).toBe(
      "En septembre 2026, 3 banques centrales sur 5 ont relevé leur taux directeur : " +
        "la Fed (+0,25 pt), la BCE (+0,25 pt) et la Banque du Japon (+0,25 pt).",
    );
    // Les sources sont derrière le volet « Sources et mises à jour » (EXT-134)
    await user.click(within(card).getByRole("button", { name: "Sources et mises à jour" }));
    const sources = within(card).getByRole("list", { name: "Sources des données" });
    expect(within(sources).getAllByRole("listitem")).toHaveLength(3);
    expect(within(sources).getByRole("link", { name: /OCDE, Data Explorer/ })).toHaveAttribute(
      "href",
      "https://data-explorer.oecd.org",
    );
    expect(sources).toHaveTextContent("CC BY 4.0");
    expect(sources).toHaveTextContent("récupéré le 28/10/2026");
  });

  it("suit la Tunisie, le mois en cours lu chaque jour et la mise à jour de l'INS", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      [MACRO_ROUTE]: () =>
        jsonResponse(200, {
          indicators: [...FAKE_MACRO_RESPONSE.indicators, ...FAKE_TUNISIA_INDICATORS],
          sources: [...FAKE_MACRO_RESPONSE.sources, ...TUNISIA_SOURCES],
        }),
    });
    await renderAppAt("/markets#economie");
    const user = userEvent.setup();

    const table = await screen.findByRole("table", { name: TABLE_NAME });
    await user.click(screen.getByRole("button", { name: "Sources et mises à jour" }));
    const tunisia = within(table)
      .getByRole("rowheader", { name: /Tunisie/ })
      .closest("tr");
    const row = normalizeSpaces(tunisia?.textContent ?? null);
    expect(row).toContain("TND");
    expect(row).toContain("7,00 %0,00 pt par rapport à septembre 2026Publié pour oct. 2026");
    expect(row).toContain("mois en cours, au 28/10/2026");
    expect(screen.getByText(/Mises à jour annoncées par les sources/).textContent).toContain(
      "Institut National de la Statistique (Tunisie) : inflation sur un an : mise à jour du 05/10/2026",
    );
    // Octobre n'est pas clos : la phrase le dit
    expect(normalizeSpaces(screen.getByText(/^En octobre 2026/).textContent)).toBe(
      "À retenir : En octobre 2026 (au 28/10/2026), aucune banque centrale n'a changé son taux directeur.",
    );
  });

  it("explique chaque indicateur dans une bulle", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets#economie");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "C'est quoi : Taux directeur ?" }));

    expect(await screen.findByText(/Taux auquel la banque centrale prête/)).toBeInTheDocument();
  });

  it("explique un tableau vide", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      [MACRO_ROUTE]: () => jsonResponse(200, { indicators: [], sources: [] }),
    });
    await renderAppAt("/markets#economie");

    expect(await screen.findByText("Aucun indicateur enregistré")).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: TABLE_NAME })).not.toBeInTheDocument();
  });

  it("affiche une erreur compréhensible et permet de réessayer", async () => {
    let isDown = true;
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      [MACRO_ROUTE]: () =>
        isDown
          ? jsonResponse(503, { status: 503, code: "HTTP_503", detail: "Service indisponible." })
          : jsonResponse(200, { indicators: [], sources: [] }),
    });
    await renderAppAt("/markets#economie");
    const user = userEvent.setup();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Indicateurs macroéconomiques indisponibles");
    expect(alert).toHaveTextContent("Service indisponible.");

    isDown = false;
    await user.click(within(alert).getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("Aucun indicateur enregistré")).toBeInTheDocument();
  });
});

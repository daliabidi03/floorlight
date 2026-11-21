import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import { marketHandlers } from "@/test/fake-market";
import { jsonResponse, renderAppAt, renderWithQueryClient } from "@/test/render";

import { EconomicCalendarCard } from "./EconomicCalendarCard";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const CALENDAR_ROUTE = "GET /api/v1/market/economic-calendar";

function normalizeSpaces(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ");
}

async function findCard() {
  return screen.findByRole("region", { name: "Calendrier économique" });
}

describe("Calendrier économique sur la page Marchés (UI-06, étape 3d)", () => {
  beforeEach(() => {
    // Seule la date est figée : les minuteries restent réelles pour les requêtes
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-29T10:26:56Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("donne l'heure publiée, le compte à rebours et la source de chaque publication", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets#economie");

    const card = await findCard();
    const events = await within(card).findByRole("list", { name: "Prochaines publications" });
    const [gdp, fomc] = within(events).getAllByRole("listitem");
    if (gdp === undefined || fomc === undefined) {
      throw new Error("deux publications attendues");
    }
    // 12:30 UTC = 13:30 à Tunis ; 10:26:56 → 12:30:00 : 2 h 03 min 04 s
    expect(normalizeSpaces(gdp.textContent)).toContain("PIB des États-Unis");
    expect(normalizeSpaces(gdp.textContent)).toContain("29/10/2026 13:30");
    expect(normalizeSpaces(gdp.textContent)).toContain("dans 2 h 03 min 04 s");
    expect(within(gdp).getByRole("link", { name: /GDP \(Advance Estimate\)/ })).toHaveAttribute(
      "href",
      "https://www.bea.gov/news/schedule",
    );
    // Sans heure publiée : le jour seul, et la date provisoire est dite
    expect(normalizeSpaces(fomc.textContent)).toContain("27/01/2027, heure non publiée");
    expect(normalizeSpaces(fomc.textContent)).toContain("date provisoire selon la source");
    expect(normalizeSpaces(fomc.textContent)).toContain("dans 90 jours");
    // La prochaine heure annoncée est mise en avant, avec son compte à rebours
    const next = within(card).getByRole("region", {
      name: "Prochaine publication à l'heure annoncée",
    });
    expect(normalizeSpaces(next.textContent)).toContain("PIB des États-Unis");
    expect(normalizeSpaces(next.textContent)).toContain("dans 2 h 03 min 04 s");
    expect(within(card).getByRole("link", { name: /Banque d'Angleterre/ })).toBeInTheDocument();
    expect(within(card).getByRole("list", { name: "Sources des données" })).toHaveTextContent(
      "Bureau of Economic Analysis",
    );
  });

  it("version courte : la publication mise en avant n'est pas répétée dans la liste (EXT-231)", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    renderWithQueryClient(
      <MemoryRouter>
        <EconomicCalendarCard title="Agenda économique" isCompact />
      </MemoryRouter>,
    );

    const card = await screen.findByRole("region", { name: "Agenda économique" });
    const next = await within(card).findByRole("region", {
      name: "Prochaine publication à l'heure annoncée",
    });
    expect(normalizeSpaces(next.textContent)).toContain("PIB des États-Unis");
    const events = within(card).getByRole("list", { name: "Prochaines publications" });
    const items = within(events).getAllByRole("listitem");
    expect(items).toHaveLength(1);
    expect(normalizeSpaces(items[0]?.textContent ?? "")).not.toContain("PIB des États-Unis");
    expect(normalizeSpaces(items[0]?.textContent ?? "")).toContain("27/01/2027");
  });

  it("explique un calendrier vide", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      [CALENDAR_ROUTE]: () => jsonResponse(200, { events: [], sources: [], otherCalendars: [] }),
    });
    await renderAppAt("/markets#economie");

    const card = await findCard();
    expect(await within(card).findByText("Aucune publication à venir")).toBeInTheDocument();
  });

  it("affiche une erreur compréhensible et permet de réessayer", async () => {
    let isDown = true;
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      [CALENDAR_ROUTE]: () =>
        isDown
          ? jsonResponse(503, {
              type: "about:blank",
              title: "Service indisponible",
              status: 503,
              detail: "Le moteur de marché ne répond pas.",
            })
          : jsonResponse(200, { events: [], sources: [], otherCalendars: [] }),
    });
    await renderAppAt("/markets#economie");

    const card = await findCard();
    expect(await within(card).findByText("Calendrier économique indisponible")).toBeInTheDocument();
    isDown = false;
    await userEvent.click(within(card).getByRole("button", { name: /Réessayer/ }));
    expect(await within(card).findByText("Aucune publication à venir")).toBeInTheDocument();
  });
});

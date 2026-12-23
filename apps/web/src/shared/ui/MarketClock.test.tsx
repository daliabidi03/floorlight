import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { MarketResponse } from "@/shared/lib/api/generated/market-engine";

import { MarketClock } from "./MarketClock";

const WEEKDAYS = ["MON", "TUE", "WED", "THU", "FRI"];

function nyse(overrides: Partial<MarketResponse> = {}): MarketResponse {
  return {
    code: "NYSE",
    name: "NYSE",
    timezone: "America/New_York",
    sessionState: "CLOSED",
    nextChangeAt: "2026-11-30T14:30:00Z",
    nextSessionState: "OPEN",
    sessions: WEEKDAYS.map((day) => ({
      opens: `${day} 09:30`,
      closes: `${day} 16:00`,
      preOpenMinutes: 0,
    })),
    upcomingCalendarDays: [],
    calendarSource: "exchange_calendars",
    calendarUntil: "2027-12-31",
    scheduleNote: null,
    city: "New York",
    latitude: null,
    longitude: null,
    referenceSymbol: null,
    ...overrides,
  };
}

describe("Horloge des places (EXT-243, jury)", () => {
  it("sans place ouverte, se replie sur la prochaine ouverture et se déplie à la demande", async () => {
    // Lundi 30/11/2026, 10 h à Paris : New York ouvre à 15 h 30, heure de Paris
    render(
      <MarketClock
        markets={[nyse()]}
        now={new Date("2026-11-30T09:00:00Z")}
        timeZone="Europe/Paris"
      />,
    );

    expect(
      screen.getByText("Aucune place en séance · prochaine ouverture : New York à 15:30"),
    ).toBeInTheDocument();
    const unfold = screen.getByRole("button", { name: "Voir les séances" });
    expect(unfold).toHaveAttribute("aria-expanded", "false");

    await userEvent.setup().click(unfold);

    expect(screen.getByRole("button", { name: "Replier" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.queryByText(/Aucune place en séance/)).toBeNull();
  });

  it("une place ouverte : la frise est dépliée, sans bouton", () => {
    render(
      <MarketClock
        markets={[nyse({ sessionState: "OPEN" })]}
        now={new Date("2026-11-30T15:00:00Z")}
        timeZone="Europe/Paris"
      />,
    );

    expect(screen.queryByRole("button", { name: "Voir les séances" })).toBeNull();
    expect(screen.queryByText(/Aucune place en séance/)).toBeNull();
  });
});

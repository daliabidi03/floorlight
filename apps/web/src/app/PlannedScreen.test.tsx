import { render, screen } from "@testing-library/react";
import { CalendarClock } from "lucide-react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import type { Screen } from "./navigation";
import { PlannedScreen } from "./PlannedScreen";

const PLANNED: Screen = {
  path: "/a-venir",
  label: "À venir",
  title: "Un écran à venir",
  description: "Ce qu'il fera.",
  requirements: ["ADM-99"],
  phase: 99,
  icon: CalendarClock,
};

describe("Écran pas encore construit", () => {
  it("l'annonce sans montrer les codes internes du projet", () => {
    render(
      <MemoryRouter>
        <PlannedScreen screen={PLANNED} />
      </MemoryRouter>,
    );

    expect(screen.getByText("Écran en préparation")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Un écran à venir");
    expect(document.body).not.toHaveTextContent(/ADM-\d|Phase \d/);
  });
});

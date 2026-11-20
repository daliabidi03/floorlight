import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useSearchParams } from "react-router";
import { describe, expect, it } from "vitest";

import { renderWithQueryClient } from "@/test/render";

import { DashboardToolbar } from "./DashboardToolbar";

function Address() {
  const [params] = useSearchParams();
  return <output aria-label="Adresse">{params.toString()}</output>;
}

describe("barre commune des tableaux de bord (EXT-201)", () => {
  it("propose les six périodes et garde le choix dans l'adresse", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <DashboardToolbar />
        <Address />
      </MemoryRouter>,
    );

    const periods = screen.getByLabelText("Période");
    expect(periods).toHaveTextContent("Aujourd'hui1 S1 M3 M6 M1 A");
    await user.click(screen.getByText("3 M"));

    expect(screen.getByRole("status", { name: "Adresse" })).toHaveTextContent("periode=3M");
    expect(screen.getByRole("button", { name: "Actualiser" })).toBeEnabled();
  });
});

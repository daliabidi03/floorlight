import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/render";

import { DataBadge } from "./DataBadge";

/** Étiquettes de données (règle d'or 6) ; « Simulé » expliqué partout par sa bulle (EXT-36). */
describe("DataBadge", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("« Simulé » s'explique en une phrase simple, bulle ouverte au clavier", async () => {
    stubPlatform({});
    renderWithQueryClient(
      <MemoryRouter>
        <DataBadge kind="simulated" />
      </MemoryRouter>,
    );
    const user = userEvent.setup();

    await user.tab();
    expect(screen.getByRole("button", { name: "C'est quoi : Simulé ?" })).toHaveFocus();
    await user.keyboard("{Enter}");

    expect(await screen.findByText(/ce n'est pas un vrai cours/)).toBeVisible();
  });

  it("les autres étiquettes gardent leur définition au survol, sans bouton en plus", () => {
    stubPlatform({});
    renderWithQueryClient(
      <MemoryRouter>
        <DataBadge kind="historical" />
      </MemoryRouter>,
    );

    expect(screen.getByText("Historique réel")).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

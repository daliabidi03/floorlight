import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/render";

import { DataBadge } from "./DataBadge";

/** Étiquettes de données (règle d'or 6) ; « Simulé », « Fictif » et « Historique réel » expliqués par leur bulle. */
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

  it.each([
    ["fictional", "Fictif", /seul le mécanisme est vrai/],
    ["historical", "Historique réel", /Cours réels du passé/],
  ] as const)(
    "« %s » s'explique aussi par sa bulle (lot 9, ADR-049 D3)",
    async (kind, label, sentence) => {
      stubPlatform({});
      renderWithQueryClient(
        <MemoryRouter>
          <DataBadge kind={kind} />
        </MemoryRouter>,
      );
      const user = userEvent.setup();

      await user.click(screen.getByRole("button", { name: `C'est quoi : ${label} ?` }));

      expect(await screen.findByText(sentence)).toBeVisible();
    },
  );

  it("les autres étiquettes gardent leur définition au survol, sans bouton en plus", () => {
    stubPlatform({});
    renderWithQueryClient(
      <MemoryRouter>
        <DataBadge kind="official" />
      </MemoryRouter>,
    );

    expect(screen.getByText("Statistique officielle")).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

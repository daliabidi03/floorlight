import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { Provenance } from "@/shared/lib/provenance";
import { renderWithQueryClient } from "@/test/render";

import { SourceHint } from "./SourceHint";

const PROVENANCE: Provenance = {
  method: "Floorlight compte les actions actives de son catalogue.",
  sources: [
    {
      name: "Bourse de Tunis",
      url: "https://tunis-stockexchange.com/",
      dataNote: "Donnée du 28/10/2026",
      retrievedAt: "2026-11-05T09:30:00Z",
    },
  ],
};

function renderHint() {
  render(
    <>
      <SourceHint provenance={PROVENANCE} label="actions">
        956
      </SourceHint>
      <button type="button">Suivant</button>
    </>,
  );
  return screen.getByRole("button", { name: "956 actions : voir la source" });
}

describe("SourceHint", () => {
  it("montre la fiche au survol, avec son nom, ses dates et son lien officiel", async () => {
    const user = userEvent.setup();
    await user.hover(renderHint());

    expect(await screen.findByText("Bourse de Tunis")).toBeInTheDocument();
    expect(screen.getByText("Donnée du 28/10/2026")).toBeInTheDocument();
    expect(screen.getByText(/^Récupérée le/)).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Source : Bourse de Tunis (nouvel onglet)" });
    expect(link).toHaveAttribute("href", "https://tunis-stockexchange.com/");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).toHaveTextContent("source");
  });

  it("au clavier, le focus montre la fiche et Entrée mène au lien", async () => {
    const user = userEvent.setup();
    renderHint();

    await user.tab();
    expect(await screen.findByText("Bourse de Tunis")).toBeInTheDocument();
    await user.keyboard("{Enter}");

    expect(screen.getByRole("link", { name: /^Source : Bourse de Tunis/ })).toHaveFocus();
  });

  it("au clavier, Tab passe au chiffre suivant et referme la fiche", async () => {
    const user = userEvent.setup();
    renderHint();

    await user.tab();
    await screen.findByText("Bourse de Tunis");
    await user.tab();

    expect(screen.getByRole("button", { name: "Suivant" })).toHaveFocus();
    await waitFor(() => {
      expect(screen.queryByText("Bourse de Tunis")).not.toBeInTheDocument();
    });
  });

  it("Échap rend le focus au chiffre, sans rouvrir la fiche", async () => {
    const user = userEvent.setup();
    const trigger = renderHint();

    await user.tab();
    await screen.findByText("Bourse de Tunis");
    await user.keyboard("{Enter}");
    await user.keyboard("{Escape}");

    expect(trigger).toHaveFocus();
    await waitFor(() => {
      expect(screen.queryByText("Bourse de Tunis")).not.toBeInTheDocument();
    });
  });

  it("au toucher, un appui ouvre la fiche", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const trigger = renderHint();

    await user.pointer([{ keys: "[TouchA]", target: trigger }]);

    expect(await screen.findByText("Bourse de Tunis")).toBeInTheDocument();
  });

  it("une source sans site n'a pas de lien", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(
      <SourceHint
        provenance={{
          kind: "simulated",
          method: "Prix simulé par le moteur de marché.",
          sources: [],
        }}
        label="Sotemail"
      >
        10,32
      </SourceHint>,
    );

    await user.hover(screen.getByRole("button", { name: "10,32 Sotemail : voir la source" }));

    expect(await screen.findByText("Prix simulé par le moteur de marché.")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});

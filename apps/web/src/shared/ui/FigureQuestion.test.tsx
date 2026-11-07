import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Provenance } from "@/shared/lib/provenance";
import { stubPlatform } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/render";

import { FigureQuestion } from "./FigureQuestion";

const PROVENANCE: Provenance = {
  kind: "computed",
  method: "Compté par Floorlight dans son catalogue.",
  sources: [],
};
const BUTTON_NAME = "D'où vient ce chiffre : 956 actions ?";

function renderQuestion() {
  renderWithQueryClient(
    <>
      <p>Autour du chiffre</p>
      <FigureQuestion provenance={PROVENANCE} label="956 actions" />
    </>,
  );
  return screen.getByRole("button", { name: BUTTON_NAME });
}

describe("le bouton « ? » d'un chiffre (EXT-20)", () => {
  beforeEach(() => {
    stubPlatform({});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("ne s'ouvre pas au survol", async () => {
    const user = userEvent.setup();
    const button = renderQuestion();

    await user.hover(button);

    expect(screen.queryByText(PROVENANCE.method ?? "")).not.toBeInTheDocument();
  });

  it("s'ouvre au clic et se ferme avec Échap, le focus revient au bouton", async () => {
    const user = userEvent.setup();
    const button = renderQuestion();

    await user.click(button);
    expect(await screen.findByText(PROVENANCE.method ?? "")).toBeVisible();

    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByText(PROVENANCE.method ?? "")).not.toBeInTheDocument();
    });
    expect(button).toHaveFocus();
  });

  it("s'ouvre au clavier et se ferme d'un clic à l'extérieur", async () => {
    const user = userEvent.setup();
    const button = renderQuestion();

    button.focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByText(PROVENANCE.method ?? "")).toBeVisible();

    await user.click(screen.getByText("Autour du chiffre"));
    await waitFor(() => {
      expect(screen.queryByText(PROVENANCE.method ?? "")).not.toBeInTheDocument();
    });
  });
});

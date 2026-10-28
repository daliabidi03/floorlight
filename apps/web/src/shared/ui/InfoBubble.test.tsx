import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { InfoBubble } from "./InfoBubble";

/** Bulle « C'est quoi ? » alimentée par le glossaire central (EXT-08). */
describe("InfoBubble", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre la définition, l'exemple chiffré et la précision propre à l'écran", async () => {
    stubPlatform({});
    renderWithQueryClient(
      <InfoBubble code="rsi" label="RSI 14" context="Ici : calculé sur 14 bougies." />,
    );

    await userEvent.click(screen.getByRole("button", { name: "C'est quoi : RSI 14 ?" }));

    expect(await screen.findByText("Indice de force relative (RSI)")).toBeVisible();
    expect(screen.getByText(/^Exemple : Hausses moyennes 2\/3/)).toBeVisible();
    expect(screen.getByText("Ici : calculé sur 14 bougies.")).toBeVisible();
  });

  it("dit que la définition est indisponible quand la plateforme ne répond pas", async () => {
    stubPlatform({
      "GET /api/v1/glossary": () => jsonResponse(503, { status: 503, code: "UNAVAILABLE" }),
    });
    renderWithQueryClient(<InfoBubble code="rsi" label="RSI" />);

    await userEvent.click(screen.getByRole("button", { name: "C'est quoi : RSI ?" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      /Définition momentanément indisponible/,
    );
  });
});

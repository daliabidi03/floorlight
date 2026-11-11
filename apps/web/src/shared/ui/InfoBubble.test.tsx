import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { InfoBubble } from "./InfoBubble";

/** La bulle vit dans l'application, donc dans son routeur (lien vers la leçon). */
function renderAt(path: string, bubble: ReactNode) {
  return renderWithQueryClient(<MemoryRouter initialEntries={[path]}>{bubble}</MemoryRouter>);
}

/** Bulle « C'est quoi ? » alimentée par le glossaire central (EXT-08). */
describe("InfoBubble", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre la définition, l'exemple chiffré et la précision propre à l'écran", async () => {
    stubPlatform({});
    renderAt(
      "/markets/KO",
      <InfoBubble code="rsi" label="RSI 14" context="Ici : calculé sur 14 bougies." />,
    );

    await userEvent.click(screen.getByRole("button", { name: "C'est quoi : RSI 14 ?" }));

    expect(await screen.findByText("Indice de force relative (RSI)")).toBeVisible();
    expect(screen.getByText(/^Exemple : Hausses moyennes 2\/3/)).toBeVisible();
    expect(screen.getByText("Ici : calculé sur 14 bougies.")).toBeVisible();
  });

  it("dit comment on obtient la valeur, sur quelles données, d'où et selon quelle norme (EXT-73)", async () => {
    stubPlatform({});
    renderAt("/markets/KO", <InfoBubble code="rsi" label="RSI 14" />);

    await userEvent.click(screen.getByRole("button", { name: "C'est quoi : RSI 14 ?" }));

    expect(await screen.findByText("Comment on l'obtient")).toBeVisible();
    for (const label of ["Sur quelles données", "D'où elles viennent", "Selon quelle norme"]) {
      expect(screen.getByText(label)).toBeVisible();
    }
    expect(screen.getByText(/New Concepts in Technical Trading Systems/)).toBeVisible();
  });

  it("mène à la leçon de l'Académie qui explique le terme (CTX-03)", async () => {
    stubPlatform({});
    renderAt("/markets/KO", <InfoBubble code="rsi" label="RSI" />);

    await userEvent.click(screen.getByRole("button", { name: "C'est quoi : RSI ?" }));

    expect(await screen.findByRole("link", { name: "Apprendre dans l'Académie" })).toHaveAttribute(
      "href",
      "/academy/lessons/rsi-macd-bollinger",
    );
  });

  it("ne propose pas la leçon qu'on est déjà en train de lire", async () => {
    stubPlatform({});
    renderAt("/academy/lessons/rsi-macd-bollinger", <InfoBubble code="rsi" label="RSI" />);

    await userEvent.click(screen.getByRole("button", { name: "C'est quoi : RSI ?" }));

    expect(await screen.findByText("Indice de force relative (RSI)")).toBeVisible();
    expect(
      screen.queryByRole("link", { name: "Apprendre dans l'Académie" }),
    ).not.toBeInTheDocument();
  });

  it("dit que la définition est indisponible quand la plateforme ne répond pas", async () => {
    stubPlatform({
      "GET /api/v1/glossary": () => jsonResponse(503, { status: 503, code: "UNAVAILABLE" }),
    });
    renderAt("/markets/KO", <InfoBubble code="rsi" label="RSI" />);

    await userEvent.click(screen.getByRole("button", { name: "C'est quoi : RSI ?" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      /Définition momentanément indisponible/,
    );
  });
});

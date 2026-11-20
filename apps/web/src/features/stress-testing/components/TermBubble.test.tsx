import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FAKE_STRESS_GUIDE } from "@/test/fake-stress-guide";
import { stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { TermBubble } from "./TermBubble";

describe("la bulle d'un terme technique (EXT-177)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("dit la définition, la valeur ici, le seuil, pourquoi il compte et son importance", async () => {
    const user = userEvent.setup();
    stubPlatform({
      "GET /api/v1/risk-lab/stress-guide": () => jsonResponse(200, FAKE_STRESS_GUIDE),
    });
    renderWithQueryClient(
      <TermBubble
        code="SOLVENCY_RATIO"
        label="Ratio de solvabilité"
        value="13,9 % au départ, 9,8 % en 2027"
      />,
    );

    await user.click(screen.getByRole("button", { name: "C'est quoi : Ratio de solvabilité ?" }));
    const bubble = await screen.findByRole("dialog");
    expect(await within(bubble).findByText(/Fonds propres nets rapportés/)).toBeVisible();
    expect(within(bubble).getByText("13,9 % au départ, 9,8 % en 2027")).toBeVisible();
    expect(within(bubble).getByText(/Rouge sous 10,0\s%/)).toBeVisible();
    expect(within(bubble).getByText("Critique")).toBeVisible();
  });

  it("explique un terme sans seuil, avec son repère", async () => {
    const user = userEvent.setup();
    stubPlatform({
      "GET /api/v1/risk-lab/stress-guide": () => jsonResponse(200, FAKE_STRESS_GUIDE),
    });
    renderWithQueryClient(<TermBubble code="PD" label="PD" />);

    await user.click(screen.getByRole("button", { name: "C'est quoi : PD ?" }));
    const bubble = await screen.findByRole("dialog");
    expect(await within(bubble).findByText(/ne rembourse pas dans l'année/)).toBeVisible();
    expect(within(bubble).getByText("Important")).toBeVisible();
    expect(within(bubble).queryByText("Seuil")).toBeNull();
  });
});

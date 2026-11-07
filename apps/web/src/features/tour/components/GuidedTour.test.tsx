import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import { renderAppAt } from "@/test/render";

import { useTourStore } from "../hooks/useTourStore";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });

function resetTour() {
  useTourStore.setState({
    status: "idle",
    stepIndex: 0,
    isDemo: false,
    hasSeenInvitation: false,
  });
}

async function openOn(path: string) {
  stubPlatform({ ...sessionHandlers(TRADER) });
  await renderAppAt(path);
}

describe("visite guidée (EXT-13)", () => {
  beforeEach(resetTour);

  it("annonce chaque étape et passe à la suivante au clavier", async () => {
    const user = userEvent.setup();
    useTourStore.setState({ status: "running", stepIndex: 0 });
    await openOn("/dashboard");

    const title = await screen.findByRole("heading", { name: "Votre tableau de bord" });
    expect(title).toHaveFocus();

    await user.tab();
    expect(screen.getByRole("button", { name: "Suivant" })).toHaveFocus();
    await user.keyboard("{Enter}");

    expect(await screen.findByRole("heading", { name: "Les marchés" })).toHaveFocus();
  });

  it("se met en pause avec Échap, et garde son étape", async () => {
    const user = userEvent.setup();
    useTourStore.setState({ status: "running", stepIndex: 1 });
    await openOn("/markets");
    await screen.findByRole("region", { name: "Visite guidée" });

    await user.keyboard("{Escape}");

    await waitFor(() => {
      expect(screen.queryByRole("region", { name: "Visite guidée" })).not.toBeInTheDocument();
    });
    expect(useTourStore.getState()).toMatchObject({ status: "paused", stepIndex: 1 });
  });

  it("se termine à la dernière étape", async () => {
    const user = userEvent.setup();
    useTourStore.setState({ status: "running", stepIndex: 99 });
    await openOn("/my-analyses");

    await user.click(await screen.findByRole("button", { name: "Terminer" }));

    expect(useTourStore.getState().status).toBe("done");
  });
});

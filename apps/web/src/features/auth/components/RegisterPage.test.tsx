import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ANONYMOUS_HANDLERS, stubPlatform } from "@/test/fake-api";
import type { FakeHandler } from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

async function fillForm(password: string, confirmation: string) {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Pseudonyme"), "Yasmine");
  await user.type(screen.getByLabelText("Adresse e-mail"), "yasmine@floorlight.test");
  await user.type(screen.getByLabelText("Mot de passe"), password);
  await user.type(screen.getByLabelText("Confirmation du mot de passe"), confirmation);
  await user.click(screen.getByRole("button", { name: "Créer mon compte" }));
}

describe("inscription (SEC-01, CTX-01)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("annonce l'e-mail de confirmation après l'inscription", async () => {
    const register = vi.fn<FakeHandler>(() =>
      jsonResponse(202, { message: "ok", isConfirmationRequired: true }),
    );
    stubPlatform({ ...ANONYMOUS_HANDLERS, "POST /api/v1/auth/register": register });
    await renderAppAt("/register");

    await fillForm("les cours montent au printemps", "les cours montent au printemps");

    expect(await screen.findByText("Vérifiez votre boîte aux lettres")).toBeInTheDocument();
    expect(screen.getByText("yasmine@floorlight.test")).toBeInTheDocument();
    expect(register).toHaveBeenCalledTimes(1);
  });

  it("invite à se connecter quand le site n'a pas de messagerie", async () => {
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      "POST /api/v1/auth/register": () =>
        jsonResponse(202, { message: "ok", isConfirmationRequired: false }),
    });
    await renderAppAt("/register");

    await fillForm("les cours montent au printemps", "les cours montent au printemps");

    expect(await screen.findByRole("link", { name: "Connectez-vous" })).toBeInTheDocument();
  });

  it("refuse deux mots de passe différents sans appeler le serveur", async () => {
    const register = vi.fn<FakeHandler>(() =>
      jsonResponse(202, { message: "ok", isConfirmationRequired: true }),
    );
    stubPlatform({ ...ANONYMOUS_HANDLERS, "POST /api/v1/auth/register": register });
    await renderAppAt("/register");

    await fillForm("les cours montent au printemps", "les cours baissent en hiver");

    expect(await screen.findByText("Les deux mots de passe sont différents.")).toBeInTheDocument();
    expect(register).not.toHaveBeenCalled();
  });

  it("affiche les règles de la politique de mot de passe renvoyées par le serveur", async () => {
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      "POST /api/v1/auth/register": () =>
        jsonResponse(400, {
          status: 400,
          code: "PASSWORD_POLICY",
          detail: "Le mot de passe ne respecte pas la politique de sécurité.",
          violations: ["Ce mot de passe fait partie des plus utilisés : choisissez-en un autre."],
        }),
    });
    await renderAppAt("/register");

    await fillForm("azertyuiop123", "azertyuiop123");

    expect(await screen.findByRole("alert")).toHaveTextContent("plus utilisés");
  });
});

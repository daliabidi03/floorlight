import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { ErrorState } from "./ErrorState";

const CORRELATION_ID = "a1240dc8-4279-4047-843b-7d385ee01eb4";

describe("état d'erreur (EXT-241, V-18)", () => {
  it("n'affiche jamais l'identifiant technique de la requête : il se copie pour le support", async () => {
    // user-event installe son propre presse-papiers : la référence copiée s'y relit
    const user = userEvent.setup();
    render(
      <ErrorState
        message="Le service a mis trop de temps à répondre."
        correlationId={CORRELATION_ID}
      />,
    );

    expect(screen.getByRole("alert")).not.toHaveTextContent(CORRELATION_ID);
    await user.click(screen.getByRole("button", { name: "Copier la référence pour le support" }));
    expect(await navigator.clipboard.readText()).toBe(CORRELATION_ID);
    expect(await screen.findByText("Référence copiée")).toBeInTheDocument();
  });
});

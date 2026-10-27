import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Button } from "./Button";
import { DataBadge } from "./DataBadge";
import { ErrorState } from "./ErrorState";

describe("Button", () => {
  it("est un bouton simple par défaut, pour ne jamais soumettre un formulaire par erreur", () => {
    render(<Button>Passer l'ordre</Button>);

    expect(screen.getByRole("button", { name: "Passer l'ordre" })).toHaveAttribute(
      "type",
      "button",
    );
  });

  it("n'appelle pas l'action quand il est désactivé", async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Indisponible
      </Button>,
    );

    await userEvent.setup().click(screen.getByRole("button"));

    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("ErrorState", () => {
  it("annonce l'erreur, donne la référence et permet de réessayer", async () => {
    const onRetry = vi.fn();
    render(
      <ErrorState message="Le service ne répond pas." correlationId="abc-123" onRetry={onRetry} />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Le service ne répond pas.");
    expect(screen.getByText("abc-123")).toBeInTheDocument();

    await userEvent.setup().click(screen.getByRole("button", { name: "Réessayer" }));

    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe("DataBadge", () => {
  it.each([
    ["simulated", "Simulé"],
    ["synthetic", "Synthétique"],
    ["replay", "Rejeu"],
    ["real-delayed", "Réel différé"],
    ["historical", "Historique réel"],
    ["computed", "Calculé"],
  ] as const)("signale les données de type %s par « %s »", (kind, label) => {
    render(<DataBadge kind={kind} />);

    expect(screen.getByText(label)).toBeInTheDocument();
  });
});

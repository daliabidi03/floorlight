import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/render";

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
  it("annonce l'erreur, propose de copier la référence et permet de réessayer", async () => {
    const onRetry = vi.fn();
    render(
      <ErrorState message="Le service ne répond pas." correlationId="abc-123" onRetry={onRetry} />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Le service ne répond pas.");
    // La référence se copie pour le support, sans s'afficher (EXT-241, V-18)
    expect(screen.getByRole("alert")).not.toHaveTextContent("abc-123");
    expect(
      screen.getByRole("button", { name: "Copier la référence pour le support" }),
    ).toBeInTheDocument();

    await userEvent.setup().click(screen.getByRole("button", { name: "Réessayer" }));

    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe("DataBadge", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("donne au survol la définition du glossaire central", async () => {
    stubPlatform({});
    renderWithQueryClient(<DataBadge kind="simulated" />);

    await waitFor(() => {
      expect(screen.getByText("Simulé").closest("span[title]")).toHaveAttribute(
        "title",
        expect.stringMatching(/^Prix calculé par le moteur de Floorlight/) as string,
      );
    });
  });

  it.each([
    ["simulated", "Simulé"],
    ["synthetic", "Synthétique"],
    ["replay", "Rejeu"],
    ["real-delayed", "Réel différé"],
    ["historical", "Historique réel"],
    ["computed", "Calculé"],
  ] as const)("signale les données de type %s par « %s »", (kind, label) => {
    renderWithQueryClient(<DataBadge kind={kind} />);

    expect(screen.getByText(label)).toBeInTheDocument();
  });
});

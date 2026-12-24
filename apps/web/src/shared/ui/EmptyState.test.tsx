import { render, screen } from "@testing-library/react";
import { Bell } from "lucide-react";
import { describe, expect, it } from "vitest";

import { EmptyState } from "./EmptyState";

describe("état vide (EXT-64, audit du 23/12/2026)", () => {
  it("montre une petite icône décorative, la cause et l'action suivante, sans photographie", () => {
    const { container } = render(
      <EmptyState
        title="Aucun ordre"
        description="Passez votre premier ordre depuis Trader."
        action={<a href="/trade">Passer un ordre</a>}
      />,
    );

    expect(screen.getByText("Aucun ordre")).toBeVisible();
    expect(screen.getByText("Passez votre premier ordre depuis Trader.")).toBeVisible();
    expect(screen.getByRole("link", { name: "Passer un ordre" })).toBeVisible();
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("prend l'icône de son sujet, même en version compacte", () => {
    const { container } = render(
      <EmptyState title="Aucune notification" description="À venir." icon={Bell} isCompact />,
    );

    expect(container.querySelector("svg")).toHaveClass("lucide-bell");
  });
});

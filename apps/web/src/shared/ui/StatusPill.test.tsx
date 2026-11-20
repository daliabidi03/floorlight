import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RiskBadge } from "./RiskBadge";
import { SourceTag } from "./SourceTag";
import { StatusPill } from "./StatusPill";

describe("pastilles de la grammaire visuelle (EXT-193)", () => {
  it("dit un état par un mot et une icône, jamais par la seule couleur", () => {
    const { container } = render(<StatusPill tone="negative">Fragile</StatusPill>);

    expect(screen.getByText("Fragile")).toBeVisible();
    expect(container.querySelector("svg[aria-hidden='true']")).not.toBeNull();
  });

  it("donne un niveau de risque en toutes lettres", () => {
    render(<RiskBadge level="HIGH" />);

    expect(screen.getByText("Risque élevé").closest("[data-tone]")).toHaveAttribute(
      "data-tone",
      "warning",
    );
  });

  it("dit l'origine d'un chiffre et ouvre sa source dans un nouvel onglet", () => {
    render(
      <>
        <SourceTag kind="estimated" />
        <SourceTag kind="published" source="CMF" href="https://www.cmf.tn/" />
      </>,
    );

    expect(screen.getByText("Estimé")).toBeVisible();
    expect(screen.getByRole("link", { name: "CMF (nouvel onglet)" })).toHaveAttribute(
      "href",
      "https://www.cmf.tn/",
    );
  });
});

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { DetailedExport } from "./DetailedExport";

describe("DetailedExport", () => {
  it("replie le dictionnaire des colonnes comme les autres volets, flèche commune et sans triangle natif (EXT-241, partie D)", async () => {
    const { container } = render(<DetailedExport entries={[]} />);

    const summary = container.querySelector("summary");
    if (summary === null) {
      throw new Error("volet du dictionnaire introuvable");
    }
    // Le triangle du navigateur est masqué ; la flèche des volets repliés le remplace
    expect(summary).toHaveClass("list-none");
    expect(summary.querySelector("svg")).not.toBeNull();
    expect(summary).toHaveTextContent("Dictionnaire des colonnes");

    await userEvent.setup().click(screen.getByText("Dictionnaire des colonnes"));
    expect(screen.getByText("date_etape")).toBeVisible();
  });
});

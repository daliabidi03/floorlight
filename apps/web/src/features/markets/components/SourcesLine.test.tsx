import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SourcesLine } from "./SourcesLine";

describe("SourcesLine", () => {
  it("dit la dernière séance des données d'un graphique, pas la date d'un téléchargement (EXT-242)", () => {
    render(
      <SourcesLine
        timezone="Africa/Tunis"
        isCompact
        sources={[
          {
            code: "YAHOO_FINANCE",
            name: "Yahoo Finance",
            url: "https://finance.yahoo.com/quote/AAPL",
            licence: "Usage personnel",
            retrievedAt: "2026-11-04T13:07:02Z",
            lastSession: "2026-11-25",
          },
        ]}
      />,
    );

    const sources = screen.getByRole("list", { name: "Sources des données" });
    expect(sources).toHaveTextContent("Yahoo Finance — dernière séance le 25/11/2026");
    expect(sources).not.toHaveTextContent("récupéré le");
    expect(screen.getByRole("link", { name: "Yahoo Finance" })).toHaveAttribute(
      "href",
      "https://finance.yahoo.com/quote/AAPL",
    );
  });
});

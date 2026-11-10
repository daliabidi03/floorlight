import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { BriefingList } from "./BriefingList";

describe("« Ce qui compte maintenant »", () => {
  it("le symbole garde la couleur du texte ; le chiffre a sa couleur et sa flèche", () => {
    const { container } = render(
      <MemoryRouter>
        <BriefingList
          items={[
            {
              key: "mover",
              subject: "KO",
              lead: "+0,95 %",
              isFigure: true,
              text: "votre position qui bouge le plus aujourd'hui.",
              tone: "gain",
              action: { label: "Ouvrir la fiche", to: "/markets/KO" },
            },
          ]}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText(/^KO/)).toHaveClass("text-text");
    const figure = screen.getByText("+0,95 %");
    expect(figure).toHaveClass("text-gain-text");
    expect(figure.querySelector("svg")).not.toBeNull();
    expect(container).toHaveTextContent("votre position qui bouge le plus aujourd'hui.");
  });
});

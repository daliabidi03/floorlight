import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Formula } from "./Formula";

describe("formule", () => {
  it("garde la place avec le texte simple, puis dessine la formule en HTML et en MathML", async () => {
    const { container } = render(<Formula tex="V = q \\times P" plainText="V = q × P" />);

    expect(screen.getByText("V = q × P")).toBeInTheDocument();
    // MathML : la formule que lisent les lecteurs d'écran (jsdom n'a pas de type MathML propre)
    await waitFor(() => {
      expect(container.querySelector("math")).not.toBeNull();
    });
    expect(container.querySelector(".katex-html")).not.toBeNull();
    expect(screen.queryByText("V = q × P")).not.toBeInTheDocument();
  });

  it("reste en texte simple tant que les polices de la formule ne sont pas arrivées", async () => {
    // Montrée plus tôt, la formule bougerait à l'arrivée de ses polices (décalage de mise en page)
    let deliverFonts: (fonts: FontFace[]) => void = () => undefined;
    const fontsArrived = new Promise<FontFace[]>((resolve) => {
      deliverFonts = resolve;
    });
    const load = vi.spyOn(document.fonts, "load").mockReturnValue(fontsArrived);
    const { container } = render(<Formula tex="V = q \\times P" plainText="V = q × P" />);

    await waitFor(() => {
      expect(load).toHaveBeenCalled();
    });
    expect(screen.getByText("V = q × P")).toBeInTheDocument();
    expect(container.querySelector(".katex")?.closest("[hidden]")).not.toBeNull();

    deliverFonts([]);
    await waitFor(() => {
      expect(screen.queryByText("V = q × P")).not.toBeInTheDocument();
    });
    expect(container.querySelector(".katex")?.closest("[hidden]")).toBeNull();
    load.mockRestore();
  });

  it("une formule que KaTeX ne sait pas lire laisse le texte simple affiché", async () => {
    const { container } = render(<Formula tex="\\frac{1}{" plainText="un sur rien" />);

    expect(await screen.findByText("un sur rien")).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByText("un sur rien")).toBeInTheDocument();
    expect(container.querySelector("math")).toBeNull();
  });
});

import { act, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { applySpace, useSpace, useSpaceTheme } from "./space";

function ThemeReadout() {
  return <p>{useSpaceTheme()}</p>;
}

function AppFrame() {
  useSpace("app");
  return <ThemeReadout />;
}

describe("espaces à thème fixe (EXT-88)", () => {
  it("la partie publique est claire, l'application sombre", () => {
    const root = document.createElement("html");

    applySpace("public", root);
    expect(root.dataset).toMatchObject({ space: "public", theme: "light" });

    applySpace("app", root);
    expect(root.dataset).toMatchObject({ space: "app", theme: "dark" });
  });

  it("le cadre de l'application pose son espace, et les graphiques lisent son thème", async () => {
    applySpace("public");

    render(<AppFrame />);

    expect(document.documentElement.dataset.space).toBe("app");
    expect(await screen.findByText("dark")).toBeInTheDocument();
    act(() => {
      applySpace("public");
    });
    expect(await screen.findByText("light")).toBeInTheDocument();
  });
});

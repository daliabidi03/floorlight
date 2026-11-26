import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { TerminalSteps } from "./TerminalSteps";

describe("étapes du stress test (EXT-241, V-20)", () => {
  it("la rangée qui défile sur téléphone se prend au clavier", () => {
    render(<TerminalSteps statuses={["done", "active"]} />);

    expect(screen.getByRole("region", { name: "Étapes du stress test" })).toHaveAttribute(
      "tabindex",
      "0",
    );
    expect(screen.getByRole("list", { name: "Étapes du stress test" })).toBeInTheDocument();
  });
});

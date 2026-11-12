import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MutedDecimals } from "./MutedDecimals";

describe("grand chiffre aux décimales atténuées (EXT-89)", () => {
  it("atténue la virgule, les décimales et la devise, et garde le texte entier", () => {
    const { container } = render(<MutedDecimals text={"100 649,29 USD"} />);

    expect(container.firstElementChild).toHaveTextContent("100 649,29 USD");
    expect(container.querySelector(".text-text-muted")?.textContent).toBe(",29 USD");
  });

  it("laisse un chiffre sans décimales tel quel", () => {
    const { container } = render(<MutedDecimals text={"150 000 JPY"} />);

    expect(container.querySelector(".text-text-muted")).toBeNull();
    expect(container.firstElementChild).toHaveTextContent("150 000 JPY");
  });
});

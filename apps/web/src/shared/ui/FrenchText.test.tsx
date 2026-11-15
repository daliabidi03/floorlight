import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FrenchText } from "./FrenchText";

describe("un titre en typographie française", () => {
  it("garde le mot et sa ponctuation sur la même ligne, sans changer le texte", () => {
    const { container } = render(
      <h1>
        <FrenchText>Volatilité et drawdown : mesurer le risque ?</FrenchText>
      </h1>,
    );

    expect(container.textContent).toBe("Volatilité et drawdown : mesurer le risque ?");
    const kept = [...container.querySelectorAll(".whitespace-nowrap")].map(
      (span) => span.textContent,
    );
    expect(kept).toEqual(["drawdown :", "risque ?"]);
  });

  it("laisse un texte sans ponctuation double, ou une heure, tel quel", () => {
    const { container } = render(
      <p>
        <FrenchText>Ouverture à 09:30</FrenchText>
      </p>,
    );

    expect(container.querySelector(".whitespace-nowrap")).toBeNull();
    expect(container.textContent).toBe("Ouverture à 09:30");
  });
});

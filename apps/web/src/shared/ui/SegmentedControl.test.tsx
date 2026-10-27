import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { SegmentedControl } from "./SegmentedControl";

function Example() {
  const [value, setValue] = useState<"D1" | "W1" | "MN1">("D1");
  return (
    <SegmentedControl
      label="Unité de temps"
      value={value}
      options={[
        { value: "D1", label: "1 j", accessibleName: "1 jour" },
        { value: "W1", label: "1 sem.", accessibleName: "1 semaine" },
        { value: "MN1", label: "1 mois" },
      ]}
      onChange={setValue}
    />
  );
}

describe("SegmentedControl", () => {
  it("se parcourt aux flèches et garde toujours une option choisie", async () => {
    const user = userEvent.setup();
    render(<Example />);
    const group = screen.getByRole("radiogroup", { name: "Unité de temps" });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "1 jour" })).toBeChecked();

    await user.tab();
    await user.keyboard("{ArrowRight}{Enter}");
    expect(screen.getByRole("radio", { name: "1 semaine" })).toBeChecked();

    // Un second clic sur l'option choisie ne la désélectionne pas
    await user.click(screen.getByRole("radio", { name: "1 semaine" }));
    expect(screen.getByRole("radio", { name: "1 semaine" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "1 mois" })).not.toBeChecked();
  });
});

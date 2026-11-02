import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { MultiCombobox } from "./MultiCombobox";

const OPTIONS = [
  { value: "CL", label: "Pétrole brut WTI (CL)" },
  { value: "GC", label: "Or (GC)" },
  { value: "KO", label: "Coca-Cola (KO)" },
];

function Harness() {
  const [values, setValues] = useState<string[]>([]);
  return (
    <MultiCombobox label="Instruments" options={OPTIONS} values={values} onChange={setValues} />
  );
}

describe("MultiCombobox", () => {
  it("choisit au clavier, puis referme les propositions pour ne rien cacher dessous", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByRole("combobox", { name: "Instruments" });

    await user.type(input, "petrole");
    expect(input).toHaveAttribute("aria-expanded", "true");
    await user.keyboard("{Enter}");

    const chosen = screen.getByRole("list", { name: "Instruments : choisis" });
    expect(chosen).toHaveTextContent("Pétrole brut WTI (CL)");
    expect(input).toHaveAttribute("aria-expanded", "false");
    // Une lettre tapée rouvre les propositions, sans celle déjà choisie
    await user.type(input, "o");
    expect(
      screen.getByRole("listbox", { name: "Instruments : propositions" }),
    ).not.toHaveTextContent("Pétrole");
  });

  it("retire la dernière valeur par Retour arrière sur un champ vide", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByRole("combobox", { name: "Instruments" });

    await user.type(input, "ko{Enter}");
    expect(screen.getByRole("list", { name: "Instruments : choisis" })).toHaveTextContent(
      "Coca-Cola",
    );
    await user.keyboard("{Backspace}");
    expect(screen.queryByRole("list", { name: "Instruments : choisis" })).not.toBeInTheDocument();
  });
});

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { ComboboxField } from "./ComboboxField";

const OPTIONS = [
  { value: "AIR", label: "AIR · Airbus", detail: "Action · EUR" },
  { value: "KO", label: "KO · Coca-Cola", detail: "Action · USD" },
];

function Picker({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <ComboboxField
        label="Instrument"
        options={OPTIONS}
        value={value}
        onChange={setValue}
        emptyMessage="Aucun instrument ne correspond."
      />
      <output>{value}</output>
    </>
  );
}

describe("champ à saisie semi-automatique", () => {
  it("filtre pendant la frappe et choisit au clavier", async () => {
    render(<Picker />);
    const user = userEvent.setup();

    await user.type(screen.getByRole("combobox", { name: "Instrument" }), "coca");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    await user.keyboard("{Enter}");

    expect(screen.getByRole("status")).toHaveTextContent("KO");
    expect(screen.getByRole("combobox")).toHaveValue("KO · Coca-Cola");
    expect(screen.getByRole("combobox")).toHaveAttribute("aria-expanded", "false");
  });

  it("parcourt les propositions avec les flèches", async () => {
    render(<Picker />);
    const user = userEvent.setup();

    await user.click(screen.getByRole("combobox"));
    await user.keyboard("{ArrowDown}{Enter}");

    expect(screen.getByRole("combobox")).toHaveValue("KO · Coca-Cola");
  });

  it("choisit à la souris", async () => {
    render(<Picker />);
    const user = userEvent.setup();

    await user.click(screen.getByRole("combobox"));
    await user.click(screen.getByRole("option", { name: /Airbus/ }));

    expect(screen.getByRole("combobox")).toHaveValue("AIR · Airbus");
  });

  it("rend la valeur choisie quand la saisie est abandonnée", async () => {
    render(<Picker initial="AIR" />);
    const user = userEvent.setup();

    await user.type(screen.getByRole("combobox"), "coca");
    await user.keyboard("{Escape}");
    expect(screen.getByRole("combobox")).toHaveValue("AIR · Airbus");

    await user.type(screen.getByRole("combobox"), "coca");
    await user.tab();
    expect(screen.getByRole("combobox")).toHaveValue("AIR · Airbus");
  });

  it("dit quand rien ne correspond", async () => {
    render(<Picker />);
    const user = userEvent.setup();

    await user.type(screen.getByRole("combobox"), "zzz");

    expect(screen.getByText("Aucun instrument ne correspond.")).toBeInTheDocument();
    expect(screen.queryAllByRole("option")).toHaveLength(0);
  });
});

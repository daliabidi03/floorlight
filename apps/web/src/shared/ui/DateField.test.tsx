import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { DateField } from "./DateField";

function Controlled({
  initial = "",
  onValueChange,
  ...bounds
}: {
  initial?: string;
  onValueChange: (value: string) => void;
  min?: string;
  max?: string;
}) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <DateField
        label="Du"
        value={value}
        {...bounds}
        onValueChange={(next) => {
          setValue(next);
          onValueChange(next);
        }}
      />
      <button
        type="button"
        onClick={() => {
          setValue("");
        }}
      >
        Effacer
      </button>
    </>
  );
}

describe("DateField (EXT-243, A.2 n° 10)", () => {
  it("s'écrit jj/mm/aaaa et rend la date du navigateur, quelle que soit sa langue", async () => {
    const onValueChange = vi.fn();
    render(<Controlled onValueChange={onValueChange} />);
    const field = screen.getByLabelText("Du");

    expect(field).toHaveAttribute("placeholder", "jj/mm/aaaa");
    expect(field).toHaveAccessibleDescription(/jour, mois, année/);
    await userEvent.type(field, "26112026");

    expect(field).toHaveValue("26/11/2026");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-11-26");
  });

  it("une date incomplète ou inexistante ne part pas, et le dit en quittant le champ", async () => {
    const onValueChange = vi.fn();
    render(<Controlled onValueChange={onValueChange} />);
    const field = screen.getByLabelText("Du");

    await userEvent.type(field, "31022026");
    await userEvent.tab();

    expect(onValueChange).not.toHaveBeenCalled();
    expect(field).toHaveAccessibleDescription(/Date incomplète ou inexistante/);
  });

  it("signale une date hors des bornes", async () => {
    render(<Controlled onValueChange={vi.fn()} min="2026-01-01" max="2026-11-27" />);
    const field = screen.getByLabelText("Du");

    await userEvent.type(field, "01122026");
    await userEvent.tab();

    expect(field).toHaveAccessibleDescription(/Au plus tard le 27\/11\/2026/);
  });

  it("réaffiche une valeur changée de l'extérieur", async () => {
    render(<Controlled initial="2026-11-26" onValueChange={vi.fn()} />);
    const field = screen.getByLabelText("Du");
    expect(field).toHaveValue("26/11/2026");

    await userEvent.click(screen.getByRole("button", { name: "Effacer" }));

    expect(field).toHaveValue("");
  });

  it("avec l'heure, comme un champ datetime-local", async () => {
    const onValueChange = vi.fn();
    render(<DateField label="Début" hasTime value="" onValueChange={onValueChange} />);

    await userEvent.type(screen.getByLabelText("Début"), "271220261800");

    expect(screen.getByLabelText("Début")).toHaveValue("27/12/2026 18:00");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-27T18:00");
  });
});

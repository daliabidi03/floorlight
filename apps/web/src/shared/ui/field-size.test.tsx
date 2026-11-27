import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SelectField } from "./SelectField";
import { TextField } from "./TextField";

describe("taille des champs (EXT-241, partie D)", () => {
  it("16 px sur téléphone seulement, 14 px dès 640 px, pour les listes comme pour la saisie", () => {
    render(
      <>
        <SelectField label="Type d'ordre" options={[{ value: "MARKET", label: "Au marché" }]} />
        <TextField label="Quantité" />
      </>,
    );

    for (const field of [
      screen.getByLabelText("Type d'ordre"),
      screen.getByLabelText("Quantité"),
    ]) {
      // `text-input` : 16 px partout (dans l'application, `text-base` vaut 14 px, EXT-242 D16)
      expect(field.className.split(" ")).toEqual(
        expect.arrayContaining(["text-input", "sm:text-sm"]),
      );
    }
  });
});

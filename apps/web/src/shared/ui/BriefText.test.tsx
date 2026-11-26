import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { wordCount } from "@/shared/lib/word-count";

import { BriefText } from "./BriefText";

describe("résumé court d'une liste (EXT-242, docs/02 règle n° 1)", () => {
  it("montre un résumé de 12 mots au plus", () => {
    render(<BriefText title="Le marché tranquille" text="Un marché calme qui monte doucement." />);
    expect(screen.getByText("Un marché calme qui monte doucement.")).toBeVisible();
  });

  it("met un résumé plus long derrière ⓘ, en entier", () => {
    const text =
      "Des acheteurs et des vendeurs se rencontrent dans un carnet d'ordres, et le prix naît de leur rencontre.";
    render(<BriefText title="Ce qui se passe sur un marché" text={text} />);
    expect(screen.queryByText(text)).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "C'est quoi : Ce qui se passe sur un marché" }),
    ).toBeVisible();
  });

  it("compte les mots comme l'audit", () => {
    expect(wordCount("  Lire,  manipuler, puis répondre au quiz. ")).toBe(6);
  });
});

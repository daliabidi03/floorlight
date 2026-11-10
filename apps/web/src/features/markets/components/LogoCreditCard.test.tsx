import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { fakeInstrumentDetail } from "@/test/fake-market";

import { LogoCreditCard } from "./LogoCreditCard";

describe("d'où vient l'image d'un instrument (EXT-65)", () => {
  it("dit sa nature, sa licence, son auteur et sa page sur Wikimedia Commons", () => {
    render(
      <LogoCreditCard
        instrument={fakeInstrumentDetail({
          logoUrl: "/api/v1/market/public/logos/KO",
          logo: {
            kind: "COMPANY_LOGO",
            licence: "Public domain",
            author: "The Coca-Cola Company",
            sourcePage: "https://commons.wikimedia.org/wiki/File:Coca-Cola_logo.svg",
          },
        })}
      />,
    );

    expect(
      screen.getByText(/Logo de la société, Public domain, The Coca-Cola Company/),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Sa page sur Wikimedia Commons/ })).toHaveAttribute(
      "href",
      "https://commons.wikimedia.org/wiki/File:Coca-Cola_logo.svg",
    );
  });

  it("sans image libre, explique le monogramme", () => {
    render(<LogoCreditCard instrument={fakeInstrumentDetail({ logoUrl: null, logo: null })} />);

    expect(screen.getByText(/ses initiales la remplacent/)).toBeInTheDocument();
  });
});

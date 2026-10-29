import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { DataTable, type DataTableColumn } from "./DataTable";
import { EmptyState } from "./EmptyState";

interface Row {
  symbol: string;
  price: number;
}

const COLUMNS: DataTableColumn<Row>[] = [
  { key: "symbol", header: "Symbole", render: (row) => row.symbol, sortValue: (row) => row.symbol },
  {
    key: "price",
    header: "Prix",
    isNumeric: true,
    render: (row) => row.price.toString(),
    sortValue: (row) => row.price,
  },
];

const ROWS: Row[] = [
  { symbol: "BETA", price: 20 },
  { symbol: "ALPHA", price: 300 },
  { symbol: "GAMMA", price: 5 },
];

function renderTable(rows: Row[] = ROWS, pageSize = 10) {
  render(
    <DataTable
      caption="Instruments"
      columns={COLUMNS}
      rows={rows}
      getRowId={(row) => row.symbol}
      pageSize={pageSize}
      emptyState={<EmptyState title="Aucun instrument" description="Rien à afficher." />}
    />,
  );
}

function symbolsInOrder(): string[] {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0]?.textContent ?? "");
}

describe("DataTable", () => {
  it("affiche les lignes dans l'ordre reçu tant qu'on ne trie pas", () => {
    renderTable();

    expect(symbolsInOrder()).toEqual(["BETA", "ALPHA", "GAMMA"]);
  });

  it("trie par ordre croissant puis décroissant et l'annonce avec aria-sort", async () => {
    const user = userEvent.setup();
    renderTable();
    const priceHeader = screen.getByRole("columnheader", { name: /Prix/ });

    await user.click(within(priceHeader).getByRole("button"));
    expect(symbolsInOrder()).toEqual(["GAMMA", "BETA", "ALPHA"]);
    expect(priceHeader).toHaveAttribute("aria-sort", "ascending");

    await user.click(within(priceHeader).getByRole("button"));
    expect(symbolsInOrder()).toEqual(["ALPHA", "BETA", "GAMMA"]);
    expect(priceHeader).toHaveAttribute("aria-sort", "descending");
  });

  it("aligne les chiffres à droite en police mono", () => {
    renderTable();

    expect(screen.getByRole("cell", { name: "300" })).toHaveClass("text-right", "font-numeric");
  });

  it("pagine les lignes et indique la page courante", async () => {
    const user = userEvent.setup();
    renderTable(ROWS, 2);

    expect(screen.getByText("Page 1 sur 2")).toBeInTheDocument();
    expect(symbolsInOrder()).toEqual(["BETA", "ALPHA"]);

    await user.click(screen.getByRole("button", { name: "Page suivante" }));

    expect(screen.getByText("Page 2 sur 2")).toBeInTheDocument();
    expect(symbolsInOrder()).toEqual(["GAMMA"]);
    expect(screen.getByRole("button", { name: "Page suivante" })).toBeDisabled();
  });

  it("se fait défiler au clavier : la zone du tableau est un groupe atteignable", () => {
    renderTable();

    const region = screen.getByRole("group", { name: "Instruments" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(within(region).getByRole("table", { name: "Instruments" })).toBeInTheDocument();
  });

  it("affiche l'état vide quand il n'y a aucune ligne", () => {
    renderTable([]);

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByText("Aucun instrument")).toBeInTheDocument();
  });
});

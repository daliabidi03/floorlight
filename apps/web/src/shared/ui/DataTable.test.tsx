import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { simulatePhoneScreen, simulateWideScreen } from "@/test/screen-size";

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
  afterEach(() => {
    vi.restoreAllMocks();
  });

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

  it("marque un tri initial donné par l'écran, sans attendre un clic (EXT-241, partie D)", () => {
    render(
      <DataTable
        caption="Instruments"
        columns={COLUMNS}
        rows={ROWS}
        getRowId={(row) => row.symbol}
        initialSort={{ key: "price", direction: "descending" }}
        emptyState={<EmptyState title="Aucun instrument" description="Rien à afficher." />}
      />,
    );

    expect(symbolsInOrder()).toEqual(["ALPHA", "BETA", "GAMMA"]);
    expect(screen.getByRole("columnheader", { name: /Prix/ })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    // Un titre de colonne de texte ne passe jamais sur deux lignes
    expect(screen.getByRole("columnheader", { name: /Symbole/ }).className).toContain(
      "whitespace-nowrap",
    );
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

  it("exporte en CSV ses colonnes, puis celles qui ne sont pas affichées", async () => {
    const user = userEvent.setup();
    const files: Blob[] = [];
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: (blob: Blob) => {
        files.push(blob);
        return "blob:export";
      },
    });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: () => undefined });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    render(
      <DataTable
        caption="Instruments"
        columns={COLUMNS.map((column) => ({
          ...column,
          csvValue: (row: Row) => String(column.sortValue?.(row)),
        }))}
        rows={ROWS.slice(0, 1)}
        getRowId={(row) => row.symbol}
        csvFileName="instruments.csv"
        csvOnlyColumns={[{ header: "Devise", value: () => "USD" }]}
        emptyState={<EmptyState title="Aucun instrument" description="Rien à afficher." />}
      />,
    );

    expect(screen.queryByRole("columnheader", { name: "Devise" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Exporter en CSV" }));

    expect(await files[0]?.text()).toContain("Symbole;Prix;Devise\r\nBETA;20;USD");
  });

  it("affiche l'état vide quand il n'y a aucune ligne", () => {
    renderTable([]);

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByText("Aucun instrument")).toBeInTheDocument();
  });

  it("sur un téléphone, une carte par ligne : titre, puis libellé et valeur", () => {
    simulatePhoneScreen();
    render(
      <DataTable
        caption="Positions"
        columns={COLUMNS}
        rows={ROWS}
        getRowId={(row) => row.symbol}
        emptyState={<EmptyState title="Vide" description="Rien" />}
        hasCardsOnPhone
      />,
    );

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    const cards = within(screen.getByRole("list", { name: "Positions" })).getAllByRole("listitem");
    expect(cards).toHaveLength(3);
    const alpha = cards.find((card) => card.textContent.includes("ALPHA"));
    if (alpha === undefined) {
      throw new Error("carte d'ALPHA introuvable");
    }
    expect(within(alpha).getByRole("term")).toHaveTextContent("Prix");
    expect(within(alpha).getByRole("definition")).toHaveTextContent("300");
    simulateWideScreen();
  });

  it("garde à une colonne de phrases assez de largeur pour ne pas passer à un mot par ligne (EXT-241, partie D)", () => {
    simulateWideScreen();
    render(
      <DataTable
        caption="Instruments"
        columns={[
          ...COLUMNS,
          { key: "why", header: "Pourquoi", isSentence: true, render: () => "Une phrase entière." },
        ]}
        rows={ROWS}
        getRowId={(row) => row.symbol}
        emptyState={<EmptyState title="Aucun instrument" description="Rien à afficher." />}
      />,
    );

    // Le tableau défile de côté (ombre de bord) plutôt que d'écraser la phrase
    expect(screen.getByRole("columnheader", { name: "Pourquoi" })).toHaveClass("min-w-64");
    const firstRow = screen.getAllByRole("row")[1];
    if (firstRow === undefined) {
      throw new Error("ligne introuvable");
    }
    expect(within(firstRow).getAllByRole("cell").at(-1)).toHaveClass("min-w-64");
  });

  it("marque la ligne choisie au bord du tableau, pas dans sa cellule (EXT-241, partie D)", () => {
    simulateWideScreen();
    render(
      <DataTable
        caption="Instruments"
        columns={COLUMNS}
        rows={ROWS}
        getRowId={(row) => row.symbol}
        selectedRowId="BETA"
        hasStickyFirstColumn
        emptyState={<EmptyState title="Aucun instrument" description="Rien à afficher." />}
      />,
    );

    const rows = screen.getAllByRole("row").slice(1);
    const chosen = rows.find((row) => row.textContent.includes("BETA"));
    const other = rows.find((row) => row.textContent.includes("ALPHA"));
    if (chosen === undefined || other === undefined) {
      throw new Error("lignes introuvables");
    }
    // Le filet est posé par le tableau sur sa première cellule, collé au bord ; le fond couvre
    // aussi la colonne figée, qui gardait le fond de la carte
    expect(chosen).toHaveAttribute("data-selected");
    const firstCell = within(chosen).getAllByRole("cell")[0];
    expect(firstCell).toHaveClass(
      "bg-surface-2",
      "shadow-[inset_2px_0_0_var(--gain),1px_0_0_var(--border)]",
    );
    expect(other).not.toHaveAttribute("data-selected");
    expect(within(other).getAllByRole("cell")[0]).toHaveClass("bg-surface-1");
  });

  it("montre une ombre au bord derrière lequel des colonnes restent cachées (EXT-43)", () => {
    simulateWideScreen();
    // Tableau de 900 px dans une carte de 600 px, au début du défilement
    vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(900);
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(600);

    renderTable();

    // L'ombre du bord droit dit qu'il reste des colonnes à voir ; rien à gauche au départ
    expect(screen.getByRole("group", { name: "Instruments" })).toHaveAttribute(
      "data-hidden-columns",
      "droite",
    );
  });
});

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { LineChart, type LineSeries } from "./LineChart";

const DATES = ["2026-10-22", "2026-10-23", "2026-10-26", "2026-10-27"];
const HOLD: LineSeries = { key: "s1", label: "Achat-conservation", values: [100, 110, 99, 121] };
const CROSSOVER: LineSeries = {
  key: "s2",
  label: "Croisement de moyennes",
  values: [100, 100, null, 104],
};

function renderChart(series: LineSeries[]) {
  return render(
    <LineChart
      label="Valeur de chaque stratégie"
      dates={DATES}
      series={series}
      formatValue={(value) => `${String(value)} USD`}
      formatAxisValue={String}
      formatAxisDate={(day) => day.slice(5)}
      formatDate={(day) => `jour ${day}`}
    />,
  );
}

/** Le dessin du graphique, dans son groupe (la légende a ses propres petits dessins). */
function drawing() {
  return screen.getByRole("group", { name: /^Graphique/ }).querySelector("svg");
}

describe("graphique en courbes", () => {
  it("a une légende dès deux séries, et écrit leur nom au bout des courbes", () => {
    const { container } = renderChart([HOLD, CROSSOVER]);

    const legend = screen.getByRole("list", { name: "Légende" });
    expect(legend).toHaveTextContent("Achat-conservation");
    expect(legend).toHaveTextContent("Croisement de moyennes");
    expect(container.querySelectorAll("path")).toHaveLength(2);
    // Nom écrit au bout de chaque courbe, dans le dessin lui-même
    expect(drawing()).toHaveTextContent("Achat-conservation");
    expect(
      screen.getByRole("group", { name: "Graphique : valeur de chaque stratégie" }),
    ).toBeInTheDocument();
  });

  it("au-delà de 4 séries, la légende seule nomme les courbes", () => {
    const many = ["s1", "s2", "s3", "s4", "s5"].map((key) => ({
      ...HOLD,
      key,
      label: `Série ${key}`,
    }));
    const { container } = renderChart(many);

    expect(container.querySelectorAll("path")).toHaveLength(5);
    expect(drawing()).not.toHaveTextContent("Série s1");
  });

  it("une seule série n'a pas de légende : le titre la nomme", () => {
    renderChart([HOLD]);

    expect(screen.queryByRole("list", { name: "Légende" })).not.toBeInTheDocument();
  });

  it("se lit au clavier : chaque séance et la valeur de chaque série, annoncées", async () => {
    const user = userEvent.setup();
    renderChart([HOLD, CROSSOVER]);

    await user.tab();
    expect(screen.getByText("jour 2026-10-27")).toBeInTheDocument();

    await user.keyboard("{ArrowLeft}");
    expect(
      screen.getByText(
        "jour 2026-10-26, Achat-conservation 99 USD, Croisement de moyennes sans valeur",
      ),
    ).toBeInTheDocument();

    await user.keyboard("{Home}");
    expect(
      screen.getByText(
        "jour 2026-10-22, Achat-conservation 100 USD, Croisement de moyennes 100 USD",
      ),
    ).toBeInTheDocument();
  });
  it("garde chaque date dans le tracé, et une date alignée sur le bord loin de la précédente", () => {
    // 28 séances : un libellé tombe à quelques séances de la fin, sans être la dernière
    const days = Array.from({ length: 28 }, (_, index) => {
      const day = new Date(Date.UTC(2026, 9, 1 + index));
      return day.toISOString().slice(0, 10);
    });
    const { container } = render(
      <LineChart
        label="Valeur"
        dates={days}
        series={[{ key: "s1", label: "Valeur", values: days.map((_, index) => 100 + index) }]}
        formatValue={String}
        formatAxisValue={String}
        formatAxisDate={(day) => day.slice(8)}
        formatDate={(day) => day}
      />,
    );
    const grid = container.querySelector("line[x1][x2]:not([x1='0'])");
    const plotRight = Number(grid?.getAttribute("x2"));
    // Les dates sont les libellés posés le plus bas, sous l'axe (les valeurs sont à gauche)
    // Les graduations sont en 12 px depuis EXT-241 (partie D)
    const smallTexts = [...container.querySelectorAll("text.text-xs")];
    const axisY = Math.max(...smallTexts.map((text) => Number(text.getAttribute("y"))));
    const dateLabels = smallTexts.filter((text) => Number(text.getAttribute("y")) === axisY);
    expect(dateLabels.length).toBeGreaterThan(2);
    // Chaque date tient dans le tracé ; une date alignée sur le bord ne chevauche pas la précédente
    const labelWidth = 64;
    const extents = dateLabels.map((label) => {
      const x = Number(label.getAttribute("x"));
      const isEnd = label.getAttribute("text-anchor") === "end";
      return isEnd
        ? { isEnd, start: x - labelWidth, end: x }
        : { isEnd, start: x - labelWidth / 2, end: x + labelWidth / 2 };
    });
    for (const [position, extent] of extents.entries()) {
      expect(extent.end).toBeLessThanOrEqual(plotRight);
      const previous = extents[position - 1];
      if (extent.isEnd && previous !== undefined) {
        expect(extent.start).toBeGreaterThanOrEqual(previous.end);
      }
    }
  });

  it("remplit une courbe de drawdown entre zéro et la courbe, pas jusqu'au bas du tracé (ADR-104)", () => {
    const { container } = render(
      <LineChart
        label="Courbe de drawdown"
        dates={DATES}
        series={[{ key: "dd", label: "Sous le plus haut", values: [0, -0.05, -0.2, 0] }]}
        formatValue={String}
        formatAxisValue={String}
        formatAxisDate={(day) => day.slice(5)}
        formatDate={(day) => day}
        area={{ trend: "down", reference: 0, fillsTo: 0 }}
      />,
    );
    const area = container.querySelector("path[fill^='url(']");
    const zeroLine = container.querySelector("line[stroke-dasharray='3 4']");
    const zeroY = Number(zeroLine?.getAttribute("y1"));
    // L'aire se referme sur la ligne de zéro : ses deux derniers points sont à sa hauteur
    const closing = (area?.getAttribute("d") ?? "").split(" L").slice(-2);
    expect(closing.map((point) => Number(point.split(",")[1]?.replace(" Z", "")))).toEqual([
      zeroY,
      zeroY,
    ]);
  });
});

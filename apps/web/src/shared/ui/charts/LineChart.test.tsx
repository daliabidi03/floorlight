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
});

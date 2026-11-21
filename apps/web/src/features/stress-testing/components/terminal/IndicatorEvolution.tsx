import { LineChart as LineChartIcon } from "lucide-react";

import { formatRate } from "@/shared/i18n/format";
import type {
  BankResultResponse,
  IndicatorGuideResponse,
  StressRunResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { Card } from "@/shared/ui/Card";
import { LineChart, type LineSeries } from "@/shared/ui/charts/LineChart";
import { DataBadge } from "@/shared/ui/DataBadge";

import { trajectoryDates, trajectoryYear } from "../../utils/stress-results";

const RATE_DIGITS = 1;
/** Solvabilité en bleu, liquidité en vert (EXT-219) : la couleur suit l'indicateur. */
const LINES = [
  { code: "SOLVENCY_RATIO", label: "Solvabilité", colorRank: 0 },
  { code: "LIQUIDITY_RATIO", label: "Liquidité", colorRank: 2 },
] as const;

/**
 * « Évolution des indicateurs » (EXT-219) : la solvabilité et la liquidité de la banque lue, des
 * bilans de départ à la fin du scénario, aux vraies années ; le minimum réglementaire de solvabilité
 * en tirets ; la valeur au bout de chaque courbe ; une légende qui masque une courbe ; l'infobulle
 * donne les valeurs exactes. Toutes les banques et tous les indicateurs : « Données détaillées ».
 */
export function IndicatorEvolution({
  run,
  bank,
  guide,
}: {
  run: StressRunResponse;
  bank: BankResultResponse;
  guide: IndicatorGuideResponse[];
}) {
  const series: LineSeries[] = LINES.flatMap((line) => {
    const path = bank.indicators.find((item) => item.code === line.code);
    return path === undefined
      ? []
      : [
          {
            key: line.code,
            label: line.label,
            values: [path.start, ...path.values],
            colorRank: line.colorRank,
          },
        ];
  });
  const rule = guide.find((item) => item.code === "SOLVENCY_RATIO");
  const minimum = rule?.basis === "REGULATORY" ? rule.red : null;
  return (
    <Card
      headingLevel={2}
      title="Évolution des indicateurs"
      icon={<LineChartIcon size={18} />}
      className="flex h-full flex-col"
      description={`${bank.bankName} : solvabilité et liquidité en %, de fin ${String(run.baseYear)} à fin ${String(run.years.at(-1) ?? run.baseYear)}. Le minimum réglementaire de solvabilité est en tirets.`}
    >
      <LineChart
        label={`Solvabilité et liquidité de ${bank.bankName} sous le scénario`}
        dates={trajectoryDates(run)}
        series={series}
        formatValue={(value) => formatRate(value, RATE_DIGITS)}
        formatAxisValue={(value) => formatRate(value, 0)}
        formatAxisDate={trajectoryYear}
        formatDate={trajectoryYear}
        keyboardHint="Flèches gauche et droite : une année à la fois."
        height={340}
        showEndValues
        isToggleable
        {...(minimum === null
          ? {}
          : {
              reference: {
                value: minimum,
                label: `Minimum réglementaire ${formatRate(minimum, RATE_DIGITS)}`,
              },
            })}
      />
      {/* Un résultat de scénario : « Simulé » (règle d'or 6), au pied de la case */}
      <div className="mt-auto flex justify-end pt-3">
        <DataBadge kind="simulated" />
      </div>
    </Card>
  );
}

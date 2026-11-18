import { ExternalLink } from "lucide-react";

import { formatNumber } from "@/shared/i18n/format";
import type {
  SupervisoryComparisonResponse,
  SupervisoryComparisonRowResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { ChartCard } from "@/shared/ui/ChartCard";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { ErrorState } from "@/shared/ui/ErrorState";
import { KeyFigures } from "@/shared/ui/KeyFigures";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useSupervisoryComparison } from "../hooks/useInternationalBanks";
import { axisMaximum, countryName, depletionText, gapText } from "../utils/supervisory-comparison";
import { BankDetailModal } from "./BankDetailModal";
import { TermBubble } from "./TermBubble";

const WIDTH = 640;
const HEIGHT = 360;
const LEFT = 48;
const BOTTOM = 40;
const TOP = 12;
const RIGHT = 12;
const DOT_RADIUS = 4.5;
const LABEL_SIZE = 12;
// À un point près, notre chaîne retrouve l'EBA : la bande autour de la diagonale
const CLOSE_GAP_POINTS = 1;
const TICK_STEP = 2;

/**
 * Chaque banque est un point : en abscisse la baisse selon l'EBA, en ordonnée la nôtre. Sur la
 * diagonale, les deux s'accordent ; dans la bande, à un point près. Les chiffres sont dans le
 * tableau, graphique ou non.
 */
function ValidationScatter({ banks }: { banks: SupervisoryComparisonRowResponse[] }) {
  const maximum = axisMaximum(banks.flatMap((bank) => [bank.ebaDepletion, bank.ourDepletion]));
  const xOf = (value: number) => LEFT + (value / maximum) * (WIDTH - LEFT - RIGHT);
  const yOf = (value: number) => HEIGHT - BOTTOM - (value / maximum) * (HEIGHT - BOTTOM - TOP);
  const ticks = Array.from({ length: maximum / TICK_STEP + 1 }, (_, index) => index * TICK_STEP);
  const band = [
    [0, CLOSE_GAP_POINTS],
    [maximum - CLOSE_GAP_POINTS, maximum],
    [maximum, maximum],
    [maximum, maximum - CLOSE_GAP_POINTS],
    [CLOSE_GAP_POINTS, 0],
    [0, 0],
  ]
    .map(([x, y]) => `${xOf(x ?? 0).toFixed(1)},${yOf(y ?? 0).toFixed(1)}`)
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
      role="img"
      aria-label="Baisse du CET1 de chaque banque, selon l'EBA et selon notre chaîne"
      className="hidden h-auto w-full sm:block"
    >
      {ticks.map((tick) => (
        <g key={tick}>
          <line
            x1={LEFT}
            x2={WIDTH - RIGHT}
            y1={yOf(tick)}
            y2={yOf(tick)}
            stroke="var(--grid-line)"
          />
          <text
            x={LEFT - 8}
            y={yOf(tick)}
            textAnchor="end"
            dominantBaseline="central"
            fontSize={LABEL_SIZE}
            fill="var(--text-muted)"
          >
            {String(tick)}
          </text>
          <text
            x={xOf(tick)}
            y={HEIGHT - BOTTOM + 18}
            textAnchor="middle"
            fontSize={LABEL_SIZE}
            fill="var(--text-muted)"
          >
            {String(tick)}
          </text>
        </g>
      ))}
      <polygon points={band} fill="var(--accent)" fillOpacity={0.12} />
      <line
        x1={xOf(0)}
        y1={yOf(0)}
        x2={xOf(maximum)}
        y2={yOf(maximum)}
        stroke="var(--accent)"
        strokeDasharray="4 4"
      />
      <text
        x={(LEFT + WIDTH - RIGHT) / 2}
        y={HEIGHT - 4}
        textAnchor="middle"
        fontSize={LABEL_SIZE}
        fill="var(--text-muted)"
      >
        Baisse selon l'EBA (points de CET1)
      </text>
      <text
        x={14}
        y={(TOP + HEIGHT - BOTTOM) / 2}
        textAnchor="middle"
        fontSize={LABEL_SIZE}
        fill="var(--text-muted)"
        transform={`rotate(-90 14 ${String((TOP + HEIGHT - BOTTOM) / 2)})`}
      >
        Notre baisse
      </text>
      {banks.map((bank) => {
        const isClose = Math.abs(bank.gap) <= CLOSE_GAP_POINTS;
        return (
          <circle
            key={bank.bankCode}
            cx={xOf(bank.ebaDepletion)}
            cy={yOf(Math.min(bank.ourDepletion, maximum))}
            r={DOT_RADIUS}
            fill={isClose ? "var(--accent)" : "var(--chart-1)"}
            stroke="var(--surface-1)"
            strokeWidth={2}
          >
            <title>
              {`${bank.name} (${countryName(bank.country)}) : EBA ${depletionText(bank.ebaDepletion)}, nous ${depletionText(bank.ourDepletion)}`}
            </title>
          </circle>
        );
      })}
    </svg>
  );
}

function ComparisonTable({ banks }: { banks: SupervisoryComparisonRowResponse[] }) {
  return (
    <DataTable<SupervisoryComparisonRowResponse>
      caption="Baisse du CET1 de chaque banque, selon l'EBA et selon notre chaîne"
      rows={banks}
      getRowId={(bank) => bank.bankCode}
      emptyState={null}
      hasCardsOnPhone
      pageSize={10}
      columns={[
        {
          key: "name",
          header: "Banque",
          // Un clic ouvre sa fiche (EXT-174) : on peut la stresser comme une autre
          render: (bank) => <BankDetailModal bank={{ code: bank.bankCode, name: bank.name }} />,
        },
        { key: "country", header: "Pays", render: (bank) => countryName(bank.country) },
        {
          key: "eba",
          header: "EBA",
          isNumeric: true,
          render: (bank) => depletionText(bank.ebaDepletion),
        },
        {
          key: "ours",
          header: "Nous",
          isNumeric: true,
          render: (bank) => depletionText(bank.ourDepletion),
        },
        { key: "gap", header: "Écart", isNumeric: true, render: (bank) => gapText(bank.gap) },
        { key: "reason", header: "Pourquoi", render: (bank) => bank.reason },
      ]}
    />
  );
}

function Loaded({ comparison }: { comparison: SupervisoryComparisonResponse }) {
  const count = comparison.banks.length;
  return (
    <div className="flex flex-col gap-5">
      <KeyFigures
        label="Notre chaîne face à l'EBA"
        figures={[
          {
            label: "À un point près",
            value: String(comparison.closeCount),
            of: `sur ${String(count)}`,
          },
          {
            label: "Baisse médiane",
            value: depletionText(comparison.medianOurDepletion),
            of: `EBA ${depletionText(comparison.medianEbaDepletion)}`,
          },
          {
            label: "Même classement",
            value: formatNumber(comparison.rankCorrelation, 2),
            of: "sur 1",
          },
        ]}
      />
      <ValidationScatter banks={comparison.banks} />
      <p aria-hidden="true" className="hidden gap-5 text-xs text-text-muted sm:flex">
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-accent" />À un point près
        </span>
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-[var(--chart-1)]" />
          Plus loin
        </span>
        <span className="flex items-center gap-2">
          <span className="w-6 border-t border-dashed border-accent" />
          Accord parfait
        </span>
      </p>
    </div>
  );
}

/**
 * La validation de notre modèle (EXT-173) : chaque banque du stress test européen, stressée par
 * notre chaîne sous le scénario de l'EBA, comparée au résultat publié par l'EBA. Dit tel quel,
 * avec la raison de chaque écart.
 */
export function SupervisoryComparisonCard() {
  const { comparison, problem, retry } = useSupervisoryComparison();
  if (problem !== null) {
    return (
      <ErrorState message={problem.detail} correlationId={problem.correlationId} onRetry={retry} />
    );
  }
  if (comparison === null) {
    return <Skeleton className="h-96 w-full" />;
  }
  return (
    <ChartCard
      title="Notre modèle face à l'EBA"
      subtitle="Stress test européen 2025 : la même banque, le même scénario, deux calculs."
      actions={
        <span className="flex items-center gap-2">
          <TermBubble code="CET1" label="CET1" />
          <DataBadge kind="computed" />
        </span>
      }
      takeaway={comparison.answer}
      dataTable={<ComparisonTable banks={comparison.banks} />}
      isContent
    >
      <Loaded comparison={comparison} />
      <details className="mt-4 text-sm text-text-muted">
        <summary className="cursor-pointer font-medium text-text">Méthode et sources</summary>
        <p className="mt-2 max-w-prose">{comparison.method}</p>
        <ul className="mt-2 flex flex-col gap-1">
          {comparison.sources.map((source) => (
            <li key={source.url}>
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-accent-text underline underline-offset-4"
              >
                {source.name}
                <ExternalLink size={12} aria-hidden="true" />
              </a>{" "}
              — {source.licence}
            </li>
          ))}
        </ul>
      </details>
    </ChartCard>
  );
}

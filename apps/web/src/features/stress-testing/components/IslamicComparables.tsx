import { ExternalLink } from "lucide-react";

import { formatNumber, formatRate } from "@/shared/i18n/format";
import type {
  ComparableFigureResponse,
  IslamicComparableResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Monogram } from "@/shared/ui/Monogram";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useIslamicComparables } from "../hooks/useBanks";
import { bankLetters } from "../utils/bank-search";

const RATE_DIGITS = 1;
const MONOGRAM_SIZE = 28;
const PERCENT = 100;

function figureOf(bank: IslamicComparableResponse, code: string): ComparableFigureResponse | null {
  return bank.figures.find((item) => item.code === code) ?? null;
}

/** « 12,1 % · p. 42 » : la valeur publiée et sa page. */
function Ratio({ figure }: { figure: ComparableFigureResponse | null }) {
  if (figure === null) {
    return <span className="text-text-muted">Non publié</span>;
  }
  return (
    <span className="whitespace-nowrap">
      <span className="font-numeric text-text">
        {formatRate(figure.value / PERCENT, RATE_DIGITS)}
      </span>
      {figure.page !== null && (
        <span className="ml-1 text-xs text-text-muted">p. {String(figure.page)}</span>
      )}
    </span>
  );
}

/**
 * Les repères du profil non conventionnel (EXT-185) : Wifak Bank et la Banque Zitouna, stressées par
 * le simulateur, et Dubai Islamic Bank, du Golfe, lue dans ses états financiers audités. Chaque
 * chiffre est publié, avec sa page ; rentabilité et part des financements sont calculées ici.
 */
export function IslamicComparables() {
  const { comparables, problem, retry } = useIslamicComparables();
  if (problem !== null) {
    return <ErrorState message={problem.detail} onRetry={retry} />;
  }
  if (comparables === null) {
    return <Skeleton className="h-64 w-full" />;
  }
  return (
    <Card
      title="Banques islamiques comparables"
      actions={<DataBadge kind="reported" />}
      headingLevel={3}
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[46rem] text-sm">
          <caption className="sr-only">
            Banques islamiques comparables, fin 2024, chiffres publiés avec leur page
          </caption>
          <thead className="text-xs text-text-muted">
            <tr>
              <th scope="col" className="py-2 pr-3 text-left font-medium">
                Banque
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">
                Total des actifs
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">
                Financements / actifs
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">
                ROE (calculé)
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">
                Solvabilité
              </th>
              <th scope="col" className="py-2 pr-3 text-left font-medium">
                Simulateur
              </th>
              <th scope="col" className="py-2 text-left font-medium">
                Source
              </th>
            </tr>
          </thead>
          <tbody>
            {comparables.map((bank) => {
              const assets = figureOf(bank, "TOTAL_ASSETS");
              return (
                <tr key={bank.code} className="border-t border-border">
                  <th scope="row" className="py-2 pr-3 text-left font-normal">
                    <span className="flex items-center gap-2">
                      <Monogram
                        symbol={bank.code}
                        letters={bankLetters(bank.name)}
                        size={MONOGRAM_SIZE}
                      />
                      <span className="font-medium text-text">{bank.name}</span>
                      <span className="font-numeric text-xs text-text-muted">{bank.country}</span>
                    </span>
                  </th>
                  <td className="py-2 pr-3 text-right font-numeric whitespace-nowrap text-text">
                    {assets === null ? "—" : `${formatNumber(assets.value, 0)} ${assets.unit}`}
                  </td>
                  <td className="py-2 pr-3 text-right font-numeric text-text">
                    {bank.financingShare === null
                      ? "—"
                      : formatRate(bank.financingShare, RATE_DIGITS)}
                  </td>
                  <td className="py-2 pr-3 text-right font-numeric text-text">
                    {bank.returnOnEquity === null
                      ? "—"
                      : formatRate(bank.returnOnEquity, RATE_DIGITS)}
                  </td>
                  <td className="py-2 pr-3 text-right">
                    <Ratio figure={figureOf(bank, "SOLVENCY_RATIO")} />
                  </td>
                  <td className="py-2 pr-3 whitespace-nowrap text-text-muted">
                    {bank.isStressed ? "Stressable" : "Repère seulement"}
                  </td>
                  <td className="py-2">
                    <a
                      href={bank.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${bank.sourceName} (nouvel onglet)`}
                      className="inline-flex items-center gap-1 text-accent-text underline underline-offset-4"
                    >
                      {bank.authority}
                      <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

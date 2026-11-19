import { formatDate, formatNumber } from "@/shared/i18n/format";
import type {
  ProfileFigureResponse,
  UntestedBankResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useUntestedBanks } from "../hooks/useBanks";
import { millionsOfDinars } from "../utils/bank-format";

const RATIO_DIGITS = 2;
const PERCENT_UNIT = "%";

/** « −0,29 % » ou « −3 MDT » : la valeur telle que publiée, avec son unité. */
function figureText(figure: ProfileFigureResponse): string {
  return figure.unit === PERCENT_UNIT
    ? `${formatNumber(figure.value, RATIO_DIGITS)} %`
    : millionsOfDinars(figure.value);
}

function UntestedBank({ bank }: { bank: UntestedBankResponse }) {
  return (
    <article className="flex flex-col gap-3" aria-label={bank.fullName}>
      <h3 className="font-semibold text-text-primary">{bank.fullName}</h3>
      <p className="max-w-prose text-sm text-text-secondary">{bank.reason}</p>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {bank.figures.map((figure) => (
          <div key={figure.label} className="flex items-baseline justify-between gap-3">
            <dt className="text-text-secondary">{figure.label}</dt>
            <dd className="text-right font-medium font-numeric text-text-primary">
              {figureText(figure)}
              <span className="ml-2 font-normal text-text-muted">
                Lu, p. {figure.pages.map(String).join(", ")}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-text-muted">
        Source :{" "}
        <a href={bank.source.url} target="_blank" rel="noopener noreferrer" className="underline">
          {bank.source.name}
        </a>
        . {bank.source.licence}.
        {bank.source.retrieved !== null && bank.source.retrieved !== undefined && (
          <> Relevé le {formatDate(bank.source.retrieved)}.</>
        )}
      </p>
    </article>
  );
}

/** Les banques cotées que le simulateur ne stresse pas, et pourquoi (EXT-171, ADR-095 D6). */
export function UntestedBanks() {
  const { banks, problem, retry } = useUntestedBanks();
  if (problem !== null) {
    return (
      <ErrorState message={problem.detail} correlationId={problem.correlationId} onRetry={retry} />
    );
  }
  if (banks === null) {
    return <Skeleton className="h-40 w-full" />;
  }
  if (banks.length === 0) {
    return null;
  }
  return (
    <Card
      title="Cotées, non testées"
      description="Une banque déjà sous le minimum réglementaire n'a pas de stress test : il mesure ce qu'un choc retire à une banque solvable."
    >
      <div className="flex flex-col gap-6">
        {banks.map((bank) => (
          <UntestedBank key={bank.code} bank={bank} />
        ))}
      </div>
    </Card>
  );
}

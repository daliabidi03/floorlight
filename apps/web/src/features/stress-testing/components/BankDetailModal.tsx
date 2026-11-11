import { useState } from "react";

import { formatNumber } from "@/shared/i18n/format";
import type { BankSummaryResponse } from "@/shared/lib/api/generated/risk-lab";
import { DataTable } from "@/shared/ui/DataTable";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Modal } from "@/shared/ui/Modal";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useBank } from "../hooks/useBanks";
import { indicatorText, millionsOfDinars } from "../utils/bank-format";

function BankDetail({ code }: { code: string }) {
  const { bank, problem, retry } = useBank(code, true);
  if (problem !== null) {
    return (
      <ErrorState message={problem.detail} correlationId={problem.correlationId} onRetry={retry} />
    );
  }
  if (bank === null) {
    return <Skeleton className="h-64 w-full" />;
  }
  return (
    <div className="flex flex-col gap-4">
      <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-text-muted">
        {bank.assumptions.map((assumption) => (
          <li key={assumption}>{assumption}</li>
        ))}
      </ul>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
        {bank.indicators.map((indicator) => (
          <div key={indicator.code} className="flex items-baseline justify-between gap-4">
            <dt className="text-sm text-text-muted">{indicator.label}</dt>
            <dd className="font-numeric text-sm text-text">
              {indicatorText(bank.indicators, indicator.code)}
            </dd>
          </div>
        ))}
      </dl>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 border-t border-border pt-4 sm:grid-cols-2">
        {bank.balance.map((line) => (
          <div key={line.label} className="flex items-baseline justify-between gap-4">
            <dt className="text-sm text-text-muted">{line.label}</dt>
            <dd className="font-numeric text-sm text-text">{millionsOfDinars(line.amount)}</dd>
          </div>
        ))}
      </dl>
      {bank.reported.length > 0 && (
        <MoreDetails label="Ce que publie la BCT">
          <DataTable
            caption="Chiffres publiés par la BCT"
            rows={bank.reported}
            getRowId={(figure) => `${figure.label}-${String(figure.year)}`}
            emptyState={null}
            hasCardsOnPhone
            pageSize={8}
            columns={[
              { key: "label", header: "Chiffre", render: (figure) => figure.label },
              { key: "year", header: "Année", render: (figure) => String(figure.year) },
              {
                key: "value",
                header: "Valeur",
                isNumeric: true,
                render: (figure) => `${formatNumber(figure.value, 1)} ${figure.unit}`,
              },
              {
                key: "where",
                header: "Où",
                render: (figure) => `${figure.table}, page ${String(figure.page)}`,
              },
            ]}
          />
        </MoreDetails>
      )}
      <p className="text-xs text-text-muted">
        Source :{" "}
        <a href={bank.source.url} target="_blank" rel="noopener noreferrer" className="underline">
          {bank.source.name}
        </a>
        . {bank.source.licence}.
      </p>
    </div>
  );
}

/** Le détail d'une banque : son bilan et d'où il vient (ST-BNK-01, règle d'or 6). */
export function BankDetailModal({ bank }: { bank: BankSummaryResponse }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Modal
      open={isOpen}
      onOpenChange={setIsOpen}
      title={bank.name}
      description={`Bilan de fin ${String(bank.baseYear)}, en millions de dinars.`}
      trigger={
        <button
          type="button"
          className="rounded-field text-left font-medium text-text underline-offset-4 hover:underline"
        >
          {bank.name}
        </button>
      }
    >
      {isOpen && <BankDetail code={bank.code} />}
    </Modal>
  );
}

import { useState } from "react";
import { Link } from "react-router";

import { formatDate, formatDateTime, formatNumber, formatRate } from "@/shared/i18n/format";
import type {
  BankDetailResponse,
  FigureOrigin,
  ProfileFigureResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { classNames } from "@/shared/lib/class-names";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Modal } from "@/shared/ui/Modal";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useBank } from "../hooks/useBanks";
import { useSupervisoryComparison } from "../hooks/useInternationalBanks";
import { useStressRuns } from "../hooks/useStressTests";
import { SEVERITY_LABELS } from "../utils/analyses";
import { bankStatus, indicatorText, millionsIn, originKind } from "../utils/bank-format";
import { resultsPath } from "../utils/launch-steps";
import { countryName } from "../utils/supervisory-comparison";

const RATE_DIGITS = 1;

/** Une banque cotée : chaque chiffre lu, calculé ou estimé, jamais confondus (EXT-171). */
const ORIGIN_LABELS: Record<FigureOrigin, string> = {
  REPORTED: "Lu",
  COMPUTED: "Calculé",
  ESTIMATED: "Estimé",
};

function whereText(figure: ProfileFigureResponse): string {
  const pages =
    figure.pages.length === 0
      ? ""
      : `p. ${figure.pages.map(String).join(", ")}${figure.method === "" ? "" : " : "}`;
  return `${pages}${figure.method}`;
}

function ProfileFigures({ figures }: { figures: ProfileFigureResponse[] }) {
  return (
    <DataTable
      caption="D'où vient chaque chiffre du profil"
      rows={figures}
      getRowId={(figure) => figure.label}
      emptyState={null}
      hasCardsOnPhone
      columns={[
        { key: "label", header: "Ligne", render: (figure) => figure.label },
        {
          key: "value",
          header: "Montant",
          isNumeric: true,
          render: (figure) => millionsIn(figure.value, undefined),
        },
        { key: "origin", header: "Origine", render: (figure) => ORIGIN_LABELS[figure.origin] },
        { key: "where", header: "Où, comment", render: whereText },
      ]}
    />
  );
}

/** Qui est la banque : pays, type, statut, taille (EXT-174). */
function Identity({ bank }: { bank: BankDetailResponse }) {
  const facts: { label: string; value: string; isNumeric?: boolean }[] = [
    { label: "Pays", value: countryName(bank.country ?? "TN") },
    {
      label: "Type",
      value: bank.bankType === "ISLAMIC" ? "Islamique" : "Conventionnelle",
    },
    { label: "Statut", value: bankStatus(bank) },
    // EXT-186 : qui contrôle la banque, ou quel exercice la publie, et la date de ses chiffres
    {
      label: bank.authority === "EBA" ? "Exercice" : "Superviseur",
      value: bank.authority === "EBA" ? "Transparence de l'EBA 2025" : "Banque centrale de Tunisie",
    },
    { label: "Données au", value: `31/12/${String(bank.baseYear)}`, isNumeric: true },
    {
      label: "Total des actifs",
      value: millionsIn(bank.totalAssets, bank.currency),
      isNumeric: true,
    },
  ];
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {bank.fullName !== bank.name && <p className="text-sm text-text">{bank.fullName}</p>}
        <DataBadge kind={originKind(bank.origin)} />
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {facts.map((fact) => (
          <div key={fact.label} className="flex flex-col gap-0.5">
            <dt className="text-xs text-text-muted">{fact.label}</dt>
            <dd
              className={classNames("text-sm text-text", fact.isNumeric === true && "font-numeric")}
            >
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/**
 * Le résultat officiel du superviseur, face au nôtre sur le même scénario (EXT-186, F-ST-31) : la
 * baisse de CET1 publiée par l'EBA, celle de Floorlight, l'écart et sa raison.
 */
function OfficialResult({ code }: { code: string }) {
  const { comparison, problem } = useSupervisoryComparison();
  const row = comparison?.banks.find((item) => item.bankCode === code);
  if (problem !== null || comparison === null || row === undefined) {
    return null;
  }
  const facts = [
    { label: "Baisse publiée par l'EBA", value: `${formatNumber(row.ebaDepletion, 1)} pt` },
    { label: "Baisse selon Floorlight", value: `${formatNumber(row.ourDepletion, 1)} pt` },
    { label: "Écart", value: `${row.gap > 0 ? "+" : ""}${formatNumber(row.gap, 1)} pt` },
  ];
  return (
    <section
      aria-labelledby="fiche-officiel"
      className="flex flex-col gap-2 border-t border-border pt-4"
    >
      <h3 id="fiche-officiel" className="font-sans text-sm font-medium text-text">
        Résultat officiel face au nôtre
      </h3>
      <dl className="grid grid-cols-3 gap-3">
        {facts.map((fact) => (
          <div key={fact.label} className="flex flex-col gap-0.5">
            <dt className="text-xs text-text-muted">{fact.label}</dt>
            <dd className="font-numeric text-sm text-text">{fact.value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-text-muted">{row.reason}</p>
    </section>
  );
}

/** Ses résultats passés : les tests où elle figurait, son plus bas dans chacun (EXT-174). */
function PastResults({ code }: { code: string }) {
  const { runs } = useStressRuns();
  if (runs === null) {
    return null;
  }
  const past = runs.flatMap((run) => {
    const tested = run.testedBanks.find((bank) => bank.code === code);
    return tested === undefined ? [] : [{ run, tested }];
  });
  return (
    <section aria-labelledby="fiche-resultats" className="flex flex-col gap-2">
      <h3 id="fiche-resultats" className="font-sans text-sm font-medium text-text">
        Ses résultats passés
      </h3>
      {past.length === 0 ? (
        <p className="text-sm text-text-muted">Aucun de vos stress tests ne l'a encore testée.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-[var(--hairline)] text-sm">
          {past.map(({ run, tested }) => (
            <li key={run.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
              <Link to={resultsPath(run.id)} className="text-text underline">
                {run.scenarioName}, {SEVERITY_LABELS[run.severity].toLowerCase()}
              </Link>
              <span className="font-numeric text-text-muted">
                {formatRate(tested.solvencyStart, RATE_DIGITS)} →{" "}
                {formatRate(tested.solvencyLowest, RATE_DIGITS)} · {formatDateTime(run.computedAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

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
    <div className="flex flex-col gap-5">
      {/* L'année des bilans vient de l'API (EXT-70) */}
      <p className="text-sm text-text-muted">
        Bilan de fin {String(bank.baseYear)}, en millions{" "}
        {bank.currency === "EUR" ? "d'euros" : "de dinars"}.
      </p>
      <Identity bank={bank} />
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 border-t border-border pt-4 sm:grid-cols-2">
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
            <dd className="font-numeric text-sm text-text">
              {millionsIn(line.amount, bank.currency)}
            </dd>
          </div>
        ))}
      </dl>
      {bank.authority === "EBA" && <OfficialResult code={bank.code} />}
      <PastResults code={bank.code} />
      {bank.assumptions.length > 0 && (
        <MoreDetails label="Ce qui est supposé">
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-text-muted">
            {bank.assumptions.map((assumption) => (
              <li key={assumption}>{assumption}</li>
            ))}
          </ul>
        </MoreDetails>
      )}
      {bank.figures !== undefined && bank.figures.length > 0 && (
        <MoreDetails label="D'où vient chaque chiffre">
          <ProfileFigures figures={bank.figures} />
        </MoreDetails>
      )}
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
        {bank.source.retrieved !== null && bank.source.retrieved !== undefined && (
          <> Relevé le {formatDate(bank.source.retrieved)}.</>
        )}
        {bank.source.reportUrl !== null && bank.source.reportUrl !== undefined && (
          <>
            {" "}
            Solvabilité :{" "}
            <a
              href={bank.source.reportUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              rapport annuel 2024
            </a>
            .
          </>
        )}
      </p>
    </div>
  );
}

/**
 * La fiche d'une banque (ST-BNK-01, EXT-171, EXT-174, règle d'or 6) : qui elle est, ses ratios, son
 * bilan, ses résultats passés, et d'où vient chaque chiffre. Ouverte d'un clic sur son nom.
 */
export function BankDetailModal({ bank }: { bank: { code: string; name: string } }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Modal
      open={isOpen}
      onOpenChange={setIsOpen}
      isWide
      title={bank.name}
      description="Qui elle est, ses chiffres, ses résultats passés et d'où ils viennent."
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

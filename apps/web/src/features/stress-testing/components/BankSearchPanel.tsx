import { ExternalLink, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { formatRate } from "@/shared/i18n/format";
import type { BankSummaryResponse } from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Monogram } from "@/shared/ui/Monogram";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";
import { TogglePill } from "@/shared/ui/TogglePill";

import { useUntestedBanks } from "../hooks/useBanks";
import { useInternationalBanks } from "../hooks/useInternationalBanks";
import { millionsIn } from "../utils/bank-format";
import {
  AUTHORITY_LABELS,
  type BankFilters,
  EUROPE,
  filterBanks,
  NO_FILTERS,
  orderBanks,
  SIZE_LABELS,
  sizeTiers,
  solvencyOf,
  bankLetters,
} from "../utils/bank-search";
import { countryName } from "../utils/supervisory-comparison";

const RATE_DIGITS = 1;
const MONOGRAM_SIZE = 28;
const TYPE_LABELS: Record<string, string> = {
  CONVENTIONAL: "Conventionnelle",
  ISLAMIC: "Islamique",
};
/** Le ratio de solvabilité de départ, en un mot (EXT-182) : publié, calculé sur du publié, ou estimé. */
const ORIGIN_TAGS: Record<string, { label: string; className: string }> = {
  REPORTED: { label: "Publié", className: "border-border text-text-muted" },
  COMPUTED: { label: "Calculé", className: "border-border text-text-muted" },
  // « Estimé » en toutes lettres (ADR-034) : le ratio de départ n'est pas publié
  ESTIMATED: { label: "Estimé", className: "border-warning text-warning-text" },
};

function OriginTag({ origin }: { origin: string | undefined }) {
  const tag = ORIGIN_TAGS[origin ?? "REPORTED"] ?? ORIGIN_TAGS.REPORTED;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${tag?.className ?? ""}`}
    >
      {tag?.label}
    </span>
  );
}

function BankRow({
  bank,
  isChecked,
  isDisabled,
  onToggle,
}: {
  bank: BankSummaryResponse;
  isChecked: boolean;
  isDisabled: boolean;
  onToggle: (isChecked: boolean) => void;
}) {
  const solvency = solvencyOf(bank);
  const authority = bank.authority ?? "BCT";
  return (
    <tr className="border-t border-border">
      <td className="py-2 pr-2 pl-3">
        <input
          type="checkbox"
          aria-label={bank.name}
          checked={isChecked}
          disabled={isDisabled && !isChecked}
          onChange={(event) => {
            onToggle(event.target.checked);
          }}
          className="size-4 accent-accent"
        />
      </td>
      <th scope="row" className="py-2 pr-3 text-left font-normal">
        <span className="flex items-center gap-2">
          <Monogram symbol={bank.code} letters={bankLetters(bank.name)} size={MONOGRAM_SIZE} />
          <span className="font-medium text-text">{bank.name}</span>
        </span>
      </th>
      <td className="py-2 pr-3">
        <abbr
          title={countryName(bank.country)}
          className="font-numeric text-text-muted no-underline"
        >
          {bank.country ?? "TN"}
        </abbr>
      </td>
      <td className="py-2 pr-3 whitespace-nowrap text-text-muted">
        {TYPE_LABELS[bank.bankType] ?? bank.bankType}
      </td>
      <td className="py-2 pr-3 text-right font-numeric whitespace-nowrap text-text">
        {millionsIn(bank.totalAssets, bank.currency)}
      </td>
      <td className="py-2 pr-3 text-right font-numeric text-text">
        {solvency === null ? "—" : formatRate(solvency, RATE_DIGITS)}
      </td>
      <td className="py-2 pr-3 font-numeric whitespace-nowrap text-text-muted">
        31/12/{String(bank.baseYear)}
      </td>
      <td className="py-2 pr-3">
        <OriginTag origin={bank.solvencyOrigin} />
      </td>
      <td className="py-2 pr-3">
        {bank.sourceUrl === undefined || bank.sourceUrl === "" ? (
          <span className="text-text-muted">{AUTHORITY_LABELS[authority] ?? authority}</span>
        ) : (
          <a
            href={bank.sourceUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={`Source de ${bank.name} : ${AUTHORITY_LABELS[authority] ?? authority} (nouvel onglet)`}
            className="inline-flex items-center gap-1 text-accent-text underline underline-offset-4"
          >
            {AUTHORITY_LABELS[authority] ?? authority}
            <ExternalLink size={12} aria-hidden="true" />
          </a>
        )}
      </td>
    </tr>
  );
}

/**
 * Choisir les banques d'un stress test (EXT-182) : une recherche par nom, quatre filtres, et une
 * ligne par vraie banque avec son pays, son type, son bilan, sa solvabilité publiée ou estimée, la
 * date de ses chiffres et sa source. Les banques de l'EBA ne sont lues qu'au premier geste dans le
 * panneau, pour ne rien charger de plus avec la page (ADR-094).
 */
export function BankSearchPanel({
  banks,
  values,
  onChange,
  maxBanks,
  recent,
}: {
  banks: BankSummaryResponse[];
  values: string[];
  onChange: (values: string[]) => void;
  maxBanks: number;
  /** Les dernières banques utilisées, proposées en premier. */
  recent: readonly string[];
}) {
  const [filters, setFilters] = useState<BankFilters>(NO_FILTERS);
  const [wantsEurope, setWantsEurope] = useState(values.some((code) => code.startsWith("EBA-")));
  const european = useInternationalBanks(wantsEurope);
  // Une banque exclue reste visible, avec sa raison, sans case à cocher (ADR-095 D6)
  const untested = useUntestedBanks(wantsEurope);
  const all = useMemo(() => [...banks, ...(european.banks ?? [])], [banks, european.banks]);
  const tiers = useMemo(() => sizeTiers(all), [all]);
  const shown = orderBanks(filterBanks(all, filters, tiers), recent);
  const chosen = values.flatMap((code) => all.find((bank) => bank.code === code) ?? []);
  const countries = [...new Set(all.map((bank) => bank.country ?? "TN"))]
    .filter((code) => code !== "TN")
    .sort();
  const update = (change: Partial<BankFilters>) => {
    setWantsEurope(true);
    setFilters({ ...filters, ...change });
  };
  return (
    <div
      className="flex flex-col gap-3"
      onFocus={() => {
        setWantsEurope(true);
      }}
    >
      {chosen.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {chosen.map((bank) => (
            <TogglePill
              key={bank.code}
              label={bank.name}
              isPressed
              onChange={() => {
                onChange(values.filter((code) => code !== bank.code));
              }}
            />
          ))}
          <span className="text-sm text-text-muted">
            {String(values.length)} sur {String(maxBanks)}
          </span>
        </div>
      )}
      {/* Deux filtres par ligne sur un téléphone, la recherche en entier au-dessus */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))]">
        <div className="col-span-2 lg:col-span-1">
          <TextField
            label="Rechercher une banque"
            type="search"
            value={filters.query}
            placeholder="BIAT, Wifak, BNP…"
            trailing={<Search size={16} aria-hidden="true" className="text-text-muted" />}
            onChange={(event) => {
              update({ query: event.target.value });
            }}
          />
        </div>
        <SelectField
          label="Pays ou zone"
          value={filters.zone}
          onChange={(event) => {
            update({ zone: event.target.value });
          }}
          options={[
            { value: "ALL", label: "Toutes" },
            { value: "TN", label: "Tunisie" },
            { value: EUROPE, label: "Europe (EBA)" },
            ...countries.map((code) => ({ value: code, label: countryName(code) })),
          ]}
        />
        <SelectField
          label="Type"
          value={filters.type}
          onChange={(event) => {
            update({ type: event.target.value });
          }}
          options={[
            { value: "ALL", label: "Tous" },
            { value: "CONVENTIONAL", label: "Conventionnelle" },
            { value: "ISLAMIC", label: "Islamique" },
          ]}
        />
        <SelectField
          label="Source"
          value={filters.authority}
          onChange={(event) => {
            update({ authority: event.target.value });
          }}
          options={[
            { value: "ALL", label: "Toutes" },
            ...Object.entries(AUTHORITY_LABELS).map(([value, label]) => ({ value, label })),
          ]}
        />
        <SelectField
          label="Taille"
          value={filters.size}
          onChange={(event) => {
            update({ size: event.target.value });
          }}
          options={[
            { value: "ALL", label: "Toutes" },
            ...Object.entries(SIZE_LABELS).map(([value, label]) => ({ value, label })),
          ]}
        />
      </div>
      {european.problem !== null && (
        <ErrorState message={european.problem.detail} onRetry={european.retry} />
      )}
      {/* Le tableau défile dans son cadre, jamais la page (EXT-182, 390 px) */}
      <div className="max-h-96 overflow-auto rounded-card border border-border">
        <table className="w-full min-w-[54rem] text-sm">
          <caption className="sr-only">Banques proposées</caption>
          <thead className="sticky top-0 bg-surface-1 text-xs text-text-muted">
            <tr>
              <th scope="col" className="py-2 pr-2 pl-3 text-left">
                <span className="sr-only">Choisir</span>
              </th>
              <th scope="col" className="py-2 pr-3 text-left font-medium">
                Banque
              </th>
              <th scope="col" className="py-2 pr-3 text-left font-medium">
                Pays
              </th>
              <th scope="col" className="py-2 pr-3 text-left font-medium">
                Type
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">
                Total bilan
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">
                Solvabilité
              </th>
              <th scope="col" className="py-2 pr-3 text-left font-medium">
                Données
              </th>
              <th scope="col" className="py-2 pr-3 text-left font-medium">
                Origine
              </th>
              <th scope="col" className="py-2 pr-3 text-left font-medium">
                Source
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((bank) => (
              <BankRow
                key={bank.code}
                bank={bank}
                isChecked={values.includes(bank.code)}
                isDisabled={values.length >= maxBanks}
                onToggle={(isChecked) => {
                  onChange(
                    isChecked
                      ? [...values, bank.code]
                      : values.filter((code) => code !== bank.code),
                  );
                }}
              />
            ))}
          </tbody>
        </table>
        {shown.length === 0 && (
          <div className="flex flex-wrap items-center gap-3 p-4 text-sm text-text-muted">
            <p>Aucune banque ne répond à ces critères.</p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setFilters(NO_FILTERS);
              }}
            >
              Effacer les filtres
            </Button>
          </div>
        )}
        {untested.banks !== null && untested.banks.length > 0 && filters.authority !== "EBA" && (
          <ul aria-label="Cotées, non testées" className="border-t border-border text-sm">
            {untested.banks.map((bank) => (
              <li
                key={bank.code}
                className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3 py-2"
              >
                <span className="font-medium text-text">{bank.name}</span>
                <span className="rounded-full border border-border px-2 py-0.5 text-xs text-text-muted">
                  Non testée
                </span>
                <span className="min-w-0 text-text-muted">{bank.reason}</span>
              </li>
            ))}
          </ul>
        )}
        {wantsEurope && european.banks === null && european.problem === null && (
          <p className="border-t border-border p-3 text-sm text-text-muted">
            Chargement des banques européennes…
          </p>
        )}
      </div>
    </div>
  );
}

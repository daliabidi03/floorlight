import { Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { type SyntheticEvent, useState } from "react";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import type { RiskLimitResponse } from "@/shared/lib/api/generated/core-api";
import type { AssetClass } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";
import { useToastStore } from "@/shared/ui/toast-store";

import { useReplaceRiskLimitsAction } from "../hooks/useRiskLimits";
import { LIMIT_KIND_LABELS } from "../utils/limit-labels";
import { type LimitRow, limitProblems, limitsRequest, rowsOf } from "../utils/limit-form";

/** Une exception vise un instrument, une classe ou une devise ; la VaR porte sur tout le portefeuille. */
const EXCEPTION_KINDS = (
  ["MAX_POSITION_WEIGHT", "MAX_ASSET_CLASS_WEIGHT", "MAX_CURRENCY_WEIGHT"] as const
).map((kind) => ({ value: kind, label: LIMIT_KIND_LABELS[kind] }));
const ASSET_CLASS_OPTIONS = (["EQUITY", "BOND", "COMMODITY", "FOREX"] as const).map(
  (assetClass) => ({
    value: assetClass,
    label: ASSET_CLASS_LABELS[assetClass as AssetClass].plural,
  }),
);
const NEW_EXCEPTION: LimitRow = {
  kind: "MAX_POSITION_WEIGHT",
  target: "",
  warningPercent: "",
  blockingPercent: "50",
};

/**
 * Régler les limites de risque du portefeuille (RSK-03, ADR-012 D21) : une règle générale par type,
 * et des exceptions pour un instrument, une classe d'actifs ou une devise ; chacune avec un seuil
 * d'avertissement, un seuil de blocage, ou les deux. Enregistré d'un seul coup.
 */
export function RiskLimitsModal({
  portfolioId,
  rules,
}: {
  portfolioId: string;
  rules: RiskLimitResponse[];
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [general, setGeneral] = useState<LimitRow[]>([]);
  const [exceptions, setExceptions] = useState<LimitRow[]>([]);
  const replace = useReplaceRiskLimitsAction();
  const notify = useToastStore((state) => state.notify);
  const problems = limitProblems([...general, ...exceptions]);

  const change = (rows: LimitRow[], index: number, update: Partial<LimitRow>) =>
    rows.map((row, rank) => (rank === index ? { ...row, ...update } : row));

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (Object.keys(problems).length > 0) {
      return;
    }
    replace.mutate(
      { portfolioId, data: limitsRequest([...general, ...exceptions]) },
      {
        onSuccess: () => {
          notify({
            tone: "success",
            title: "Limites enregistrées",
            description: "Elles s'appliquent dès le prochain ordre.",
          });
          setIsOpen(false);
        },
      },
    );
  };

  return (
    <Modal
      open={isOpen}
      onOpenChange={(next) => {
        setIsOpen(next);
        replace.reset();
        if (next) {
          const rows = rowsOf(rules);
          setGeneral(rows.general);
          setExceptions(rows.exceptions);
        }
      }}
      title="Limites de risque"
      description="Part de la valeur du portefeuille, en pourcentage. Au-delà du seuil d'avertissement, le feu de risque passe à l'orange et l'ordre reste possible ; au-delà du seuil de blocage, l'ordre qui alourdirait la part est refusé. Laissez un seuil vide pour ne pas l'utiliser."
      trigger={
        <Button
          variant="secondary"
          size="sm"
          icon={<SlidersHorizontal size={16} aria-hidden="true" />}
        >
          Modifier les limites
        </Button>
      }
    >
      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-sm font-medium text-text">Règles générales</legend>
          {general.map((row, index) => (
            <div
              key={row.kind}
              className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_9rem_9rem] sm:items-start"
            >
              <p className="text-sm text-text sm:pt-7">{LIMIT_KIND_LABELS[row.kind]}</p>
              <TextField
                label={`Avertissement en % : ${LIMIT_KIND_LABELS[row.kind]}`}
                inputMode="decimal"
                value={row.warningPercent}
                error={problems[index]?.warning}
                onChange={(event) => {
                  setGeneral(change(general, index, { warningPercent: event.target.value }));
                }}
              />
              <TextField
                label={`Blocage en % : ${LIMIT_KIND_LABELS[row.kind]}`}
                inputMode="decimal"
                value={row.blockingPercent}
                error={problems[index]?.blocking}
                onChange={(event) => {
                  setGeneral(change(general, index, { blockingPercent: event.target.value }));
                }}
              />
            </div>
          ))}
        </fieldset>
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-sm font-medium text-text">
            Exceptions (un instrument, une classe d'actifs, une devise)
          </legend>
          {exceptions.length === 0 && (
            <p className="text-sm text-text-muted">
              Aucune : les règles générales valent pour tout.
            </p>
          )}
          {exceptions.map((row, index) => {
            const rank = general.length + index;
            const label = `Exception ${String(index + 1)}`;
            return (
              <div
                key={`exception-${String(index)}`}
                className="grid grid-cols-1 gap-2 rounded-card border border-border p-3 sm:grid-cols-2"
              >
                <SelectField
                  label={`${label} : type`}
                  options={EXCEPTION_KINDS}
                  value={row.kind}
                  onChange={(event) => {
                    setExceptions(
                      change(exceptions, index, {
                        kind: event.target.value as LimitRow["kind"],
                        target: "",
                      }),
                    );
                  }}
                />
                {row.kind === "MAX_ASSET_CLASS_WEIGHT" ? (
                  <SelectField
                    label={`${label} : classe d'actifs`}
                    options={[{ value: "", label: "Choisir une classe" }, ...ASSET_CLASS_OPTIONS]}
                    value={row.target}
                    onChange={(event) => {
                      setExceptions(change(exceptions, index, { target: event.target.value }));
                    }}
                  />
                ) : (
                  <TextField
                    label={`${label} : ${row.kind === "MAX_CURRENCY_WEIGHT" ? "devise (EUR…)" : "symbole (KO…)"}`}
                    autoComplete="off"
                    value={row.target}
                    onChange={(event) => {
                      setExceptions(change(exceptions, index, { target: event.target.value }));
                    }}
                  />
                )}
                <TextField
                  label={`${label} : avertissement en %`}
                  inputMode="decimal"
                  value={row.warningPercent}
                  error={problems[rank]?.warning}
                  onChange={(event) => {
                    setExceptions(
                      change(exceptions, index, { warningPercent: event.target.value }),
                    );
                  }}
                />
                <TextField
                  label={`${label} : blocage en %`}
                  inputMode="decimal"
                  value={row.blockingPercent}
                  error={problems[rank]?.blocking}
                  onChange={(event) => {
                    setExceptions(
                      change(exceptions, index, { blockingPercent: event.target.value }),
                    );
                  }}
                />
                <div className="sm:col-span-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    icon={<Trash2 size={16} aria-hidden="true" />}
                    aria-label={`Retirer l'exception ${String(index + 1)}`}
                    onClick={() => {
                      setExceptions(exceptions.filter((_, rankOf) => rankOf !== index));
                    }}
                  >
                    Retirer
                  </Button>
                </div>
              </div>
            );
          })}
          <div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<Plus size={16} aria-hidden="true" />}
              onClick={() => {
                setExceptions([...exceptions, NEW_EXCEPTION]);
              }}
            >
              Ajouter une exception
            </Button>
          </div>
        </fieldset>
        {replace.isError && <ProblemNotice problem={toProblem(replace.error)} />}
        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setIsOpen(false);
            }}
          >
            Annuler
          </Button>
          <Button type="submit" disabled={replace.isPending}>
            Enregistrer
          </Button>
        </div>
      </form>
    </Modal>
  );
}

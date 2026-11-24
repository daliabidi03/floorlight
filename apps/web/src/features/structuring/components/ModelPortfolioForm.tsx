import { Plus, Trash2 } from "lucide-react";
import { type SyntheticEvent, useEffect, useId, useRef, useState } from "react";

import { formatNumber } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import { Button } from "@/shared/ui/Button";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";
import { StatusPill, type StatusTone } from "@/shared/ui/StatusPill";
import { TextField } from "@/shared/ui/TextField";

import { useModelPortfolioActions } from "../hooks/useModelPortfolios";
import { allocationColorOf } from "../utils/allocation-slices";
import { allocatedBasisPoints, draftColorRanks } from "../utils/draft-allocation";
import {
  basisPointsToShare,
  percentToBasisPoints,
  totalBasisPoints,
  WHOLE_BASIS_POINTS,
} from "../utils/structuring-text";

const CURRENCIES = [
  { value: "USD", label: "USD" },
  { value: "EUR", label: "EUR" },
  { value: "TND", label: "TND" },
];
const DEFAULT_CURRENCY = "USD";
const MIN_LINES = 2;
const MAX_LINES = 20;
const BASIS_POINTS_PER_PERCENT = 100;
const FIRST_LINES: DraftLine[] = [
  { key: 1, symbol: "", percent: "" },
  { key: 2, symbol: "", percent: "" },
];

/**
 * Une ligne d'allocation, sur toute largeur : pastille, symbole, part, retrait ; la mini-barre
 * passe dessous quand la case est étroite, entre la part et le retrait sinon (image 4).
 */
const ROW_GRID =
  "grid grid-cols-[0.75rem_minmax(0,1fr)_7.5rem_2.75rem] items-center gap-x-2 gap-y-1.5 " +
  "@sm:grid-cols-[0.75rem_minmax(0,1fr)_7.5rem_minmax(3rem,5rem)_2.75rem]";

/** Une part saisie : à droite, en chiffres de même largeur (on compare des colonnes de parts). */
const PART_INPUT_STYLE = { textAlign: "right", fontVariantNumeric: "tabular-nums" } as const;

/** Une ligne saisie, telle quelle : symbole et part en % (texte). */
export interface DraftShare {
  symbol: string;
  percent: string;
}

/** Ce que l'utilisateur a saisi, tel quel, pour la vue d'ensemble du modèle (EXT-236-R2). */
export interface ModelDraft {
  name: string;
  currency: string;
  lines: DraftShare[];
}

interface DraftLine {
  key: number;
  symbol: string;
  percent: string;
}

/**
 * Construire un portefeuille modèle (EXT-145 ; composition de l'image 4, EXT-236-R2) : l'identité
 * du modèle (nom, description, devise), puis la configuration de l'allocation, une ligne par
 * instrument avec la pastille de sa couleur dans l'anneau et une mini-barre de sa part ; le total
 * et son état ; « Construire le modèle » et « Réinitialiser ». Le total doit faire 100 % ; le
 * serveur vérifie que chaque symbole est négociable.
 */
export function ModelPortfolioForm({
  onDone,
  onDraftChange,
}: {
  onDone: () => void;
  /** Ce qui est saisi, à chaque changement : la vue d'ensemble le redit (EXT-236, EXT-236-R2). */
  onDraftChange?: (draft: ModelDraft) => void;
}) {
  const actions = useModelPortfolioActions();
  const identityId = useId();
  const submitReasonId = useId();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  // La description, facultative, s'ouvre à la demande : la saisie des parts remonte d'autant
  const [isDescriptionOpen, setIsDescriptionOpen] = useState(false);
  const descriptionRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (isDescriptionOpen) {
      descriptionRef.current?.focus();
    }
  }, [isDescriptionOpen]);
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY);
  const [lines, setLines] = useState<DraftLine[]>(FIRST_LINES);
  const total = totalBasisPoints(lines.map((line) => line.percent));
  useEffect(() => {
    onDraftChange?.({
      name,
      currency,
      lines: lines.map((line) => ({ symbol: line.symbol, percent: line.percent })),
    });
  }, [name, currency, lines, onDraftChange]);
  const isWhole = total === WHOLE_BASIS_POINTS;
  const allocated = allocatedBasisPoints(lines);
  const colorRanks = draftColorRanks(lines);

  const update = (key: number, change: Partial<DraftLine>) => {
    setLines((current) =>
      current.map((line) => (line.key === key ? { ...line, ...change } : line)),
    );
  };
  const reset = () => {
    setName("");
    setDescription("");
    setIsDescriptionOpen(false);
    setCurrency(DEFAULT_CURRENCY);
    setLines(FIRST_LINES);
  };
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (!isWhole) {
      return;
    }
    actions.create(
      {
        name,
        description,
        referenceCurrency: currency,
        lines: lines.map((line) => ({
          symbol: line.symbol.trim().toUpperCase(),
          weight: basisPointsToShare(percentToBasisPoints(line.percent) ?? 0),
        })),
      },
      onDone,
    );
  };
  const balance = balanceOf(allocated, total !== null);
  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <section aria-labelledby={identityId} className="@container flex flex-col gap-3">
        <h3 id={identityId} className="text-sm font-semibold text-text">
          Identité du modèle
        </h3>
        <div className="grid grid-cols-1 gap-3 @sm:grid-cols-[minmax(0,1fr)_8.5rem]">
          <TextField
            label="Nom"
            value={name}
            required
            minLength={3}
            maxLength={80}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
          <SelectField
            label="Devise de référence"
            options={CURRENCIES}
            value={currency}
            onChange={(event) => {
              setCurrency(event.target.value);
            }}
          />
        </div>
        {isDescriptionOpen ? (
          <TextField
            ref={descriptionRef}
            label="Description (facultative)"
            value={description}
            maxLength={300}
            onChange={(event) => {
              setDescription(event.target.value);
            }}
          />
        ) : (
          <div>
            <Button
              variant="ghost"
              size="sm"
              icon={<Plus size={16} aria-hidden="true" />}
              onClick={() => {
                setIsDescriptionOpen(true);
              }}
            >
              Ajouter une description
            </Button>
          </div>
        )}
      </section>
      <div className="border-t border-border pt-4">
        <fieldset className="@container flex flex-col gap-2">
          <legend className="mb-3 text-sm font-semibold text-text">
            Configuration de l'allocation
          </legend>
          {/* Les titres des colonnes, pour l'œil : chaque champ garde son propre libellé lu */}
          <div aria-hidden="true" className={classNames(ROW_GRID, "text-xs text-text-muted")}>
            <span />
            <span>Instrument</span>
            <span>Part (%)</span>
            <span className="hidden @sm:block" />
            <span />
          </div>
          {lines.map((line, index) => {
            const rank = colorRanks[index] ?? null;
            const color = rank === null ? null : allocationColorOf(rank);
            const basisPoints = percentToBasisPoints(line.percent) ?? 0;
            return (
              <div key={line.key} className={ROW_GRID}>
                {/* La couleur de la ligne dans l'anneau ; un rond en pointillés tant qu'elle n'y
                    est pas (un carré vide passait pour une case à cocher) */}
                <span
                  aria-hidden="true"
                  className={classNames(
                    "size-3",
                    color === null
                      ? "rounded-full border border-dashed border-text-faint"
                      : "rounded-[3px]",
                  )}
                  style={color === null ? undefined : { background: color }}
                />
                <TextField
                  label={`Symbole ${String(index + 1)}`}
                  isLabelHidden
                  placeholder="ex. AAPL"
                  value={line.symbol}
                  autoCapitalize="characters"
                  maxLength={20}
                  onChange={(event) => {
                    update(line.key, { symbol: event.target.value });
                  }}
                />
                {/* La part alignée à droite, en chiffres de même largeur, avec son « % » dans le
                    champ (image 4) */}
                <TextField
                  label={`Part ${String(index + 1)} (%)`}
                  isLabelHidden
                  inputMode="decimal"
                  value={line.percent}
                  style={PART_INPUT_STYLE}
                  trailing={
                    <span aria-hidden="true" className="pr-2.5 text-sm text-text-muted">
                      %
                    </span>
                  }
                  onChange={(event) => {
                    update(line.key, { percent: event.target.value });
                  }}
                />
                {/* La mini-barre de la part, sur 100 % : redit le chiffre saisi, cachée aux
                    lecteurs d'écran ; sous la ligne quand la case est étroite */}
                <span
                  aria-hidden="true"
                  className="order-last col-span-2 col-start-2 block h-1.5 overflow-hidden rounded-full bg-border/70 @sm:order-none @sm:col-span-1 @sm:col-start-auto"
                >
                  <span
                    className="block h-full rounded-full"
                    style={{
                      width: `${String(Math.min(100, basisPoints / BASIS_POINTS_PER_PERCENT))}%`,
                      background: color ?? "var(--border)",
                    }}
                  />
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Retirer la ligne ${String(index + 1)}`}
                  disabled={lines.length <= MIN_LINES}
                  onClick={() => {
                    setLines((current) => current.filter((item) => item.key !== line.key));
                  }}
                  icon={<Trash2 size={16} aria-hidden="true" />}
                />
              </div>
            );
          })}
          <div className="mt-1">
            <Button
              variant="secondary"
              size="sm"
              disabled={lines.length >= MAX_LINES}
              icon={<Plus size={16} aria-hidden="true" />}
              onClick={() => {
                setLines((current) => [
                  ...current,
                  {
                    key: Math.max(...current.map((item) => item.key)) + 1,
                    symbol: "",
                    percent: "",
                  },
                ]);
              }}
            >
              Ajouter un instrument
            </Button>
          </div>
          {/* Le total et son état, annoncés à chaque changement */}
          <div
            role="status"
            className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-field border border-border bg-surface-2/40 px-3 py-2.5"
          >
            <p className="text-sm text-text">
              Allocation totale :{" "}
              <span className="font-numeric font-semibold">
                {allocated === null
                  ? "—"
                  : `${formatNumber(allocated / BASIS_POINTS_PER_PERCENT, 2)} %`}
              </span>
            </p>
            <StatusPill tone={balance.tone}>{balance.label}</StatusPill>
          </div>
        </fieldset>
      </div>
      {actions.createProblem !== null && (
        <Notice tone="error" title="Modèle refusé">
          {actions.createProblem.detail}
        </Notice>
      )}
      <div className="flex flex-col items-center gap-2 border-t border-border pt-4">
        <Button
          type="submit"
          className="w-full"
          disabled={!isWhole || actions.isCreating}
          aria-describedby={isWhole ? undefined : submitReasonId}
        >
          Construire le modèle
        </Button>
        {/* Pourquoi le bouton attend : un bouton grisé ne le dit pas seul */}
        {!isWhole && (
          <p id={submitReasonId} className="w-full text-center text-xs text-text-muted">
            Chaque ligne doit avoir une part, et leur total faire&nbsp;100&nbsp;%.
          </p>
        )}
        <Button variant="ghost" size="sm" onClick={reset}>
          Réinitialiser
        </Button>
      </div>
    </form>
  );
}

/**
 * L'état du total saisi, à côté de la somme des parts lisibles : rien de saisi, ce qui manque ou ce
 * qui dépasse 100 %, des lignes encore incomplètes, ou équilibré (la seule façon de construire).
 */
function balanceOf(
  allocated: number | null,
  isComplete: boolean,
): { tone: StatusTone; label: string } {
  if (allocated === null) {
    return { tone: "neutral", label: "Parts à saisir" };
  }
  if (allocated !== WHOLE_BASIS_POINTS) {
    const gap = Math.abs(WHOLE_BASIS_POINTS - allocated) / BASIS_POINTS_PER_PERCENT;
    return allocated < WHOLE_BASIS_POINTS
      ? { tone: "warning", label: `Il manque ${formatNumber(gap, 2)} %` }
      : { tone: "warning", label: `${formatNumber(gap, 2)} % de trop` };
  }
  return isComplete
    ? { tone: "positive", label: "Allocation équilibrée" }
    : { tone: "warning", label: "Lignes à compléter" };
}

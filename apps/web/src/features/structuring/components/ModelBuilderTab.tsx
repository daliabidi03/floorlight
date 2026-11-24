import { useCallback, useId, useState } from "react";

import { countOf, formatNumber } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import { Card } from "@/shared/ui/Card";
import { DataTable } from "@/shared/ui/DataTable";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { StatusPill, type StatusTone } from "@/shared/ui/StatusPill";
import { StepChain } from "@/shared/ui/StepChain";

import { allocationColorOf } from "../utils/allocation-slices";
import {
  allocatedBasisPoints,
  draftColorRanks,
  type DraftLineState,
  draftLineState,
  draftSlices,
} from "../utils/draft-allocation";
import {
  percentToBasisPoints,
  WHOLE_BASIS_POINTS,
  totalBasisPoints,
} from "../utils/structuring-text";
import { DraftAllocationRing } from "./DraftAllocationRing";
import { type ModelDraft, ModelPortfolioForm } from "./ModelPortfolioForm";

const BASIS_POINTS_PER_PERCENT = 100;
const MIN_NAME_LENGTH = 3;
const STEP_ASSETS = 0;
const STEP_WEIGHTS = 1;
const STEP_CHECK = 2;
const STEP_VIEW = 3;

const STEPS = [
  { title: "Actifs", text: "Choisissez les instruments." },
  { title: "Pondérations", text: "Donnez à chacun sa part." },
  { title: "Validation", text: "Le total fait 100 %." },
  { title: "Visualisation", text: "L'anneau redit vos parts." },
  { title: "Enregistrement", text: "Le serveur mesure le modèle." },
];

const EMPTY_DRAFT: ModelDraft = { name: "", currency: "USD", lines: [] };

/** Le libellé et le ton de l'état d'une ligne saisie : le mot dit l'état, la couleur le souligne. */
const LINE_STATES: Record<DraftLineState, { label: string; tone: StatusTone }> = {
  READY: { label: "Prête", tone: "positive" },
  SHARE_TO_REVIEW: { label: "Part à revoir", tone: "warning" },
  SYMBOL_MISSING: { label: "Symbole à saisir", tone: "warning" },
  EMPTY: { label: "Vide", tone: "neutral" },
};

interface LineRow {
  key: string;
  position: number;
  symbol: string;
  basisPoints: number | null;
  rank: number | null;
  state: DraftLineState;
}

/**
 * Construire un portefeuille modèle, en onglet (EXT-145, EXT-236 ; composition de l'image 4,
 * EXT-236-R2) : les paramètres à gauche (40 %), la vue d'ensemble du modèle à droite (60 %) — le
 * brouillon (nom, devise, lignes prêtes, état), l'anneau et sa légende, la barre empilée, puis
 * l'état de chaque ligne. Tout est relu dans ce qui est saisi, sans rien compléter ; le serveur
 * mesure le modèle (volatilité, VaR…) une fois enregistré. Aucune autre action que « Construire
 * le modèle » et « Réinitialiser » n'existe.
 */
export function ModelBuilderTab({ onBuilt }: { onBuilt: () => void }) {
  const [draft, setDraft] = useState<ModelDraft>(EMPTY_DRAFT);
  const onDraftChange = useCallback((next: ModelDraft) => {
    setDraft(next);
  }, []);
  const ringId = useId();
  const slices = draftSlices(draft.lines);
  const total = totalBasisPoints(draft.lines.map((line) => line.percent));
  const isWhole = total === WHOLE_BASIS_POINTS;
  const name = draft.name.trim();
  const isReady = isWhole && name.length >= MIN_NAME_LENGTH;
  const ranks = draftColorRanks(draft.lines);
  const rows: LineRow[] = draft.lines.map((line, index) => ({
    key: String(index),
    position: index + 1,
    symbol: line.symbol.trim().toUpperCase(),
    basisPoints: percentToBasisPoints(line.percent),
    rank: ranks[index] ?? null,
    state: draftLineState(line),
  }));
  const readyCount = rows.filter((row) => row.state === "READY").length;
  const allocated = allocatedBasisPoints(draft.lines);
  const draftState = draftStateOf(allocated, isWhole, isReady);
  // Où l'on en est : des actifs à choisir, des parts à donner, un total à ajuster, puis l'aperçu
  const currentStep =
    slices.length === 0
      ? STEP_ASSETS
      : total === null
        ? STEP_WEIGHTS
        : isWhole
          ? STEP_VIEW
          : STEP_CHECK;
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,40fr)_minmax(0,60fr)] xl:items-start">
        <Card isPanel title="Paramètres du modèle" headingLevel={2}>
          <ModelPortfolioForm onDone={onBuilt} onDraftChange={onDraftChange} />
        </Card>
        <div className="min-w-0 xl:sticky xl:top-4">
          <Card isPanel title="Vue d'ensemble du modèle" headingLevel={2}>
            <div className="flex flex-col gap-6">
              {/* Le brouillon en un coup d'œil : son nom, son état, sa devise, ses lignes prêtes et
                  la somme saisie ; l'état dit ce qui manque, sans redire la consigne */}
              <div className="flex flex-col gap-1.5 rounded-card border border-border bg-surface-2/40 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p
                    className={classNames(
                      "min-w-0 truncate text-base font-semibold",
                      name === "" ? "text-text-muted" : "text-text",
                    )}
                  >
                    {name === "" ? "Modèle sans nom" : name}
                  </p>
                  <StatusPill tone={draftState.tone}>{draftState.label}</StatusPill>
                </div>
                {/* Deux lignes voulues, aux groupes insécables : jamais de « · » seul en fin de ligne */}
                <div className="flex flex-col text-xs text-text-muted">
                  <p>Non enregistré · devise {draft.currency}</p>
                  <p>
                    <span className="whitespace-nowrap">
                      {countOf(readyCount, "ligne prête", "lignes prêtes")} sur {draft.lines.length}
                    </span>{" "}
                    ·{" "}
                    <span className="whitespace-nowrap">
                      réparti{" "}
                      <span className="font-numeric">
                        {allocated === null
                          ? "—"
                          : `${formatNumber(allocated / BASIS_POINTS_PER_PERCENT, 2)} %`}
                      </span>
                    </span>
                  </p>
                </div>
              </div>
              <section aria-labelledby={ringId} className="flex flex-col gap-3">
                <h3 id={ringId} className="text-sm font-semibold text-text">
                  Répartition saisie
                </h3>
                <DraftAllocationRing lines={draft.lines} />
              </section>
              <DataTable
                caption="État des lignes saisies"
                rows={rows}
                getRowId={(row) => row.key}
                isDense
                emptyState={null}
                columns={[
                  {
                    key: "line",
                    header: "Ligne",
                    render: (row) => (
                      <span className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className={classNames(
                            "size-3 shrink-0",
                            row.rank === null
                              ? "rounded-full border border-dashed border-text-faint"
                              : "rounded-[3px]",
                          )}
                          style={
                            row.rank === null
                              ? undefined
                              : { background: allocationColorOf(row.rank) }
                          }
                        />
                        {row.symbol === "" ? (
                          <span className="text-text-muted">Ligne {row.position}</span>
                        ) : (
                          <span className="font-numeric">{row.symbol}</span>
                        )}
                      </span>
                    ),
                  },
                  {
                    key: "share",
                    header: "Part",
                    isNumeric: true,
                    render: (row) =>
                      row.basisPoints === null
                        ? "—"
                        : `${formatNumber(row.basisPoints / BASIS_POINTS_PER_PERCENT, 2)} %`,
                  },
                  {
                    key: "state",
                    header: "État",
                    // Une largeur fixe, celle de la plus longue pastille : la colonne des parts ne
                    // saute plus quand un état change pendant la saisie
                    render: (row) => (
                      <span className="inline-block w-36">
                        <StatusPill tone={LINE_STATES[row.state].tone}>
                          {LINE_STATES[row.state].label}
                        </StatusPill>
                      </span>
                    ),
                  },
                ]}
              />
              <p className="text-xs text-text-muted">
                Vos parts telles que saisies ; le serveur vérifie chaque symbole à l'enregistrement,
                puis mesure le risque du modèle.
              </p>
            </div>
          </Card>
        </div>
      </div>
      {/* Les cinq étapes, repliées sous les deux panneaux (critique du 24/11/2026 : dépliées, elles
          pesaient autant que les panneaux) ; l'état du brouillon est dit en tête de la vue d'ensemble */}
      <MoreDetails label="Les cinq étapes de la construction">
        <StepChain
          steps={STEPS}
          label="Construire un modèle, étape par étape"
          currentIndex={currentStep}
          isCompactOnPhone
        />
      </MoreDetails>
    </div>
  );
}

/** L'état du brouillon, en tête de la vue d'ensemble : le même sens que le total à gauche. */
function draftStateOf(
  allocated: number | null,
  isWhole: boolean,
  isReady: boolean,
): { tone: StatusTone; label: string } {
  if (isReady) {
    return { tone: "positive", label: "Prêt à construire" };
  }
  if (isWhole) {
    return { tone: "warning", label: "Nom à saisir" };
  }
  return allocated === null
    ? { tone: "neutral", label: "Brouillon" }
    : { tone: "warning", label: "À ajuster" };
}

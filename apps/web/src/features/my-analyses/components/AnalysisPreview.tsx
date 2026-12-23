import type { ReactNode } from "react";
import { Link } from "react-router";

import { BacktestReportButton } from "@/features/strategies/components/BacktestReportButton";
import { formatDateTime } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import { Button } from "@/shared/ui/Button";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { EmptyState } from "@/shared/ui/EmptyState";
import { StatusPill, type StatusTone } from "@/shared/ui/StatusPill";
import { Tabs } from "@/shared/ui/Tabs";

import {
  ANALYSIS_STATUSES,
  ANALYSIS_TYPES,
  type AnalysisEntry,
  type AnalysisSources,
} from "../utils/analysis-index";
import {
  entryKeyOf,
  instrumentPageOf,
  ORIGIN_LABELS,
  originOf,
  type PreviewGroup,
  previewGroups,
} from "../utils/analysis-preview";
import { WeeklyReportDownloadButton } from "./WeeklyReportDownloadButton";

interface AnalysisPreviewProps {
  entry: AnalysisEntry | null;
  sources: AnalysisSources;
  onOpenPrediction: (id: string) => void;
  onOpenAssetAnalysis: (id: string) => void;
}

/** Les groupes de réglages et de méthode, rangés à part du résultat (EXT-236). */
const SETTINGS_GROUPS = new Set(["Réglages"]);
const METHOD_GROUPS = new Set(["Modèle"]);

/**
 * L'analyse choisie dans l'historique (EXT-234, EXT-236) : son en-tête (type, origine IA, manuelle ou
 * automatique, instrument et lien vers sa fiche, date de calcul, statut, nature des données), ses
 * actions (rouvrir, rapport PDF quand il existe), puis ses chiffres titrés, lus dans le résumé déjà
 * reçu, en onglets « Vue d'ensemble », « Paramètres » et « Méthodologie » quand ils ont un contenu.
 * Jamais de recommandation ni de cible : seulement ce que le calcul a donné.
 */
export function AnalysisPreview({
  entry,
  sources,
  onOpenPrediction,
  onOpenAssetAnalysis,
}: AnalysisPreviewProps) {
  if (entry === null) {
    return (
      <Card isPanel title="Analyse choisie" headingLevel={2}>
        <EmptyState
          isCompact
          title="Aucune analyse choisie"
          description="Choisissez « Voir » sur une ligne de l'historique."
        />
      </Card>
    );
  }
  const origin = originOf(entry.type);
  const symbol = instrumentPageOf(entry);
  const groups = previewGroups(entry, sources);
  const backtest =
    entry.type === "BACKTEST" ? sources.backtests?.find((item) => item.id === entry.id) : undefined;
  const report =
    entry.type === "WEEKLY_REPORT"
      ? sources.weeklyReports?.find((item) => item.id === entry.id)
      : undefined;
  const { reopen } = entry;
  const parts = partsOf(groups);
  const actions = (
    <div className="flex flex-wrap items-center gap-2">
      {reopen.kind === "link" && (
        <ButtonLink to={reopen.to} variant="primary" size="sm">
          Rouvrir
        </ButtonLink>
      )}
      {(reopen.kind === "prediction" || reopen.kind === "asset") && (
        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            if (reopen.kind === "prediction") {
              onOpenPrediction(reopen.id);
            } else {
              onOpenAssetAnalysis(reopen.id);
            }
          }}
        >
          Rouvrir
        </Button>
      )}
      {backtest !== undefined && <BacktestReportButton backtest={backtest} />}
      {report !== undefined && <WeeklyReportDownloadButton report={report} />}
    </div>
  );
  return (
    <Card isPanel hasLargeTitle title={entry.title} headingLevel={2} actions={actions}>
      <div className="flex flex-col gap-5">
        {/* Le résultat d'abord, puis le résumé de l'objet (EXT-243, jury : la valeur arrivait sous
            140 px de métadonnées) */}
        {parts.length === 1 && parts[0] !== undefined && (
          <GroupGrid groups={parts[0].groups} isHeadlined={parts[0].value === "overview"} />
        )}
        {parts.length > 1 && (
          // Une analyse, ses onglets : en changer revient à « Vue d'ensemble » (un onglet absent de la
          // suivante laissait le détail vide)
          <Tabs
            key={entryKeyOf(entry)}
            label={`Détail de ${entry.title}`}
            items={parts.map((part) => ({
              value: part.value,
              label: part.label,
              content: <GroupGrid groups={part.groups} isHeadlined={part.value === "overview"} />,
            }))}
          />
        )}
        {/* Le résumé de l'objet en lignes libellé / valeur (image 3, section « Résumé ») */}
        <section aria-labelledby={`resume-${entryKeyOf(entry)}`} className="flex flex-col gap-2">
          <h3 id={`resume-${entryKeyOf(entry)}`} className="text-base font-semibold text-text">
            Résumé
          </h3>
          <dl className="grid grid-cols-1 overflow-hidden rounded-card border border-border text-sm sm:grid-cols-2">
            <SummaryRow label="Type">
              {ANALYSIS_TYPES[entry.type]}
              {entry.isSynthetic && <DataBadge kind="synthetic" />}
            </SummaryRow>
            <SummaryRow label="Instrument">
              {symbol === null ? (
                <span className="font-numeric">{entry.instrument ?? "—"}</span>
              ) : (
                <Link
                  to={`/markets/${encodeURIComponent(symbol)}`}
                  className="font-medium text-accent-text underline-offset-4 hover:underline"
                >
                  Fiche de {symbol}
                </Link>
              )}
            </SummaryRow>
            <SummaryRow label="Calculée le">
              <span className="font-numeric">{formatDateTime(entry.at)}</span>
            </SummaryRow>
            <SummaryRow label="Statut">
              <StatusPill tone={STATUS_TONES[entry.status]}>
                {ANALYSIS_STATUSES[entry.status]}
              </StatusPill>
              {entry.detail !== null && entry.status !== "DONE" && (
                <span className="block w-full text-xs text-text-muted">{entry.detail}</span>
              )}
            </SummaryRow>
            {origin !== null && (
              <SummaryRow label="Origine" isWide>
                {/* Le badge, puis sa phrase une seule fois : elle n'est plus répétée pour les
                    lecteurs d'écran ni dans une bulle (EXT-242) */}
                <span className="inline-flex items-center rounded-full border border-border px-2 py-0.5 text-xs font-medium text-text">
                  {ORIGIN_LABELS[origin].badge}
                </span>
                <span className="min-w-0 flex-1 text-text-muted">
                  {ORIGIN_LABELS[origin].label}
                </span>
              </SummaryRow>
            )}
          </dl>
        </section>
      </div>
    </Card>
  );
}

/** Le ton de la pastille de chaque statut : jamais la couleur seule, le mot est écrit. */
const STATUS_TONES: Record<AnalysisEntry["status"], StatusTone> = {
  DONE: "positive",
  QUEUED: "neutral",
  RUNNING: "info",
  FAILED: "negative",
  CANCELLED: "neutral",
};

/** Une ligne du résumé : le libellé pâle dans une colonne fixe, la valeur juste à côté (image 3). */
function SummaryRow({
  label,
  isWide = false,
  children,
}: {
  label: string;
  isWide?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={classNames(
        "grid grid-cols-[6rem_minmax(0,1fr)] items-start gap-3 border-b border-border px-3 py-2 last:border-b-0 sm:grid-cols-[7rem_minmax(0,1fr)]",
        isWide && "sm:col-span-2",
      )}
    >
      <dt className="text-text-muted">{label}</dt>
      <dd className="flex min-w-0 items-center gap-2 text-text">{children}</dd>
    </div>
  );
}

type PartValue = "overview" | "settings" | "method";

/** Les groupes du résumé rangés en parties (EXT-236) ; une partie n'existe que si elle a un groupe. */
function partsOf(
  groups: PreviewGroup[],
): { value: PartValue; label: string; groups: PreviewGroup[] }[] {
  const parts = [
    {
      value: "overview" as const,
      label: "Vue d'ensemble",
      groups: groups.filter(
        (group) => !SETTINGS_GROUPS.has(group.title) && !METHOD_GROUPS.has(group.title),
      ),
    },
    {
      value: "settings" as const,
      label: "Paramètres",
      groups: groups.filter((group) => SETTINGS_GROUPS.has(group.title)),
    },
    {
      value: "method" as const,
      label: "Méthodologie",
      groups: groups.filter((group) => METHOD_GROUPS.has(group.title)),
    },
  ];
  return parts.filter((part) => part.groups.length > 0);
}

/** La couleur du trait sous un grand chiffre, d'après le signe écrit en tête de sa valeur. */
function underlineOf(value: string): string {
  const sign = value.trim().charAt(0);
  if (sign === "+") {
    return "bg-gain";
  }
  if (sign === "-" || sign === "−") {
    return "bg-loss";
  }
  return "bg-border";
}

/** Au-delà, un groupe n'est plus montré en grands chiffres : il resterait illisible. */
const MAX_HEADLINE_FIGURES = 6;

/**
 * Les groupes titrés côte à côte quand le panneau a la place (requête de conteneur). Dans la vue
 * d'ensemble, le premier groupe, le résultat principal, est écrit en grands chiffres (EXT-236) :
 * les mêmes valeurs, lues dans le résumé, sans rien calculer.
 */
function GroupGrid({
  groups,
  isHeadlined = false,
}: {
  groups: PreviewGroup[];
  isHeadlined?: boolean;
}) {
  const [first, ...others] = groups;
  const headline =
    isHeadlined && first !== undefined && first.figures.length <= MAX_HEADLINE_FIGURES
      ? first
      : undefined;
  const rest = headline === undefined ? groups : others;
  return (
    <div className="@container flex flex-col gap-4">
      {headline !== undefined && (
        <section aria-label={headline.title} className="flex flex-col gap-3">
          <h3 className="text-base font-semibold text-text">{headline.title}</h3>
          <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-card border border-border bg-border @[22rem]:grid-cols-2 @2xl:grid-cols-3">
            {headline.figures.map((figure, rank) => (
              // La première valeur est le résultat de l'analyse, plus grande ; les suivantes, ses
              // références ou ses compléments. Sur deux colonnes, un nombre impair de valeurs
              // laissait une case vide : le résultat prend alors toute la ligne (EXT-241, partie D)
              <div
                key={figure.label}
                className={classNames(
                  "flex min-w-0 flex-col gap-1 px-4 pt-3.5 pb-3",
                  rank === 0 ? "bg-surface-2" : "bg-surface-1",
                  rank === 0 &&
                    headline.figures.length % 2 === 1 &&
                    headline.figures.length > 1 &&
                    "@[22rem]:col-span-2 @2xl:col-span-1",
                )}
              >
                {/* Le libellé prend la hauteur qui reste : les valeurs d'une rangée s'alignent,
                    même quand un libellé passe sur deux lignes (EXT-241, partie D) */}
                <dt className="flex-1 text-xs text-text-muted">{figure.label}</dt>
                <dd
                  className={
                    rank === 0
                      ? "font-numeric text-2xl text-text"
                      : "font-numeric text-lg text-text"
                  }
                >
                  {figure.value}
                </dd>
                {/* Le trait sous le chiffre (image 3) : sous le résultat principal seul, vert s'il
                    commence par « + », rouge par « − » (critique du 24/11/2026 : du vert partout se
                    lisait « bon » partout). Un trait gris sous les autres se lisait comme un
                    chargement oublié : plus de trait sans signe (EXT-241, partie D) */}
                {rank === 0 && underlineOf(figure.value) !== "bg-border" && (
                  <span
                    aria-hidden="true"
                    className={classNames(
                      "mt-1 h-0.5 w-10 rounded-full",
                      underlineOf(figure.value),
                    )}
                  />
                )}
              </div>
            ))}
          </dl>
        </section>
      )}
      {/* Un groupe seul prend toute la largeur : à côté d'une case vide, il laissait la moitié du
          panneau sans contenu (EXT-241, partie D) */}
      <div
        className={classNames(
          "grid grid-cols-1 gap-4",
          rest.length > 1 && "@lg:grid-cols-2",
          rest.length > 2 && "@3xl:grid-cols-3",
        )}
      >
        {rest.map((group) => (
          <section
            key={group.title}
            aria-label={group.title}
            className="flex flex-col gap-2 rounded-card border border-border bg-surface-2/40 p-4"
          >
            <h3 className="text-sm font-semibold text-text">{group.title}</h3>
            <dl className="flex flex-col gap-1.5 text-sm">
              {group.figures.map((figure) => (
                <div key={figure.label} className="flex items-baseline justify-between gap-3">
                  <dt className="text-text-muted">{figure.label}</dt>
                  <dd className="text-right font-numeric text-text">{figure.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </div>
  );
}

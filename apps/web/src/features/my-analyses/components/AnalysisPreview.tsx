import { Link } from "react-router";

import { BacktestReportButton } from "@/features/strategies/components/BacktestReportButton";
import { formatDateTime } from "@/shared/i18n/format";
import { Button } from "@/shared/ui/Button";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { EmptyState } from "@/shared/ui/EmptyState";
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
        <ButtonLink to={reopen.to} variant="secondary" size="sm">
          Rouvrir
        </ButtonLink>
      )}
      {(reopen.kind === "prediction" || reopen.kind === "asset") && (
        <Button
          variant="secondary"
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
        {/* L'en-tête de l'objet (EXT-236) : chaque fait avec son intitulé, en grille */}
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-b border-border pb-4 sm:grid-cols-4">
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-text-muted">Type</dt>
            <dd className="flex flex-wrap items-center gap-2 text-sm text-text">
              {ANALYSIS_TYPES[entry.type]}
              {entry.isSynthetic && <DataBadge kind="synthetic" />}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-text-muted">Instrument</dt>
            <dd className="text-sm text-text">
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
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-text-muted">Calculée le</dt>
            <dd className="font-numeric text-sm text-text">{formatDateTime(entry.at)}</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-text-muted">Statut</dt>
            <dd className="text-sm text-text">
              {ANALYSIS_STATUSES[entry.status]}
              {entry.detail !== null && entry.status !== "DONE" && (
                <span className="block text-xs text-text-muted">{entry.detail}</span>
              )}
            </dd>
          </div>
          {origin !== null && (
            <div className="col-span-2 flex flex-col gap-0.5 sm:col-span-4">
              <dt className="text-xs text-text-muted">Origine</dt>
              <dd className="flex flex-wrap items-center gap-2 text-sm text-text">
                <span
                  className="inline-flex items-center rounded-full border border-border px-2 py-0.5 text-xs font-medium text-text"
                  title={ORIGIN_LABELS[origin].label}
                >
                  {ORIGIN_LABELS[origin].badge}
                  <span className="sr-only"> : {ORIGIN_LABELS[origin].label}</span>
                </span>
                <span className="text-text-muted">{ORIGIN_LABELS[origin].label}</span>
              </dd>
            </div>
          )}
        </dl>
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
      </div>
    </Card>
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
          <h3 className="text-sm font-semibold text-text">{headline.title}</h3>
          <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-card border border-border bg-border @md:grid-cols-2 @2xl:grid-cols-3">
            {headline.figures.map((figure, rank) => (
              // La première valeur est le résultat de l'analyse, plus grande ; les suivantes, ses
              // références ou ses compléments
              <div
                key={figure.label}
                className={
                  rank === 0
                    ? "flex min-w-0 flex-col gap-1 bg-surface-2 px-4 py-3.5"
                    : "flex min-w-0 flex-col gap-1 bg-surface-1 px-4 py-3.5"
                }
              >
                <dt className="text-xs text-text-muted">{figure.label}</dt>
                <dd
                  className={
                    rank === 0
                      ? "font-numeric text-2xl text-text"
                      : "font-numeric text-lg text-text"
                  }
                >
                  {figure.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <div className="grid grid-cols-1 gap-4 @lg:grid-cols-2 @3xl:grid-cols-3">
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

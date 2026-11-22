import { Link } from "react-router";

import { BacktestReportButton } from "@/features/strategies/components/BacktestReportButton";
import { formatDateTime } from "@/shared/i18n/format";
import { Button } from "@/shared/ui/Button";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { EmptyState } from "@/shared/ui/EmptyState";

import {
  ANALYSIS_STATUSES,
  ANALYSIS_TYPES,
  type AnalysisEntry,
  type AnalysisSources,
} from "../utils/analysis-index";
import {
  instrumentPageOf,
  ORIGIN_LABELS,
  originOf,
  previewGroups,
} from "../utils/analysis-preview";
import { WeeklyReportDownloadButton } from "./WeeklyReportDownloadButton";

interface AnalysisPreviewProps {
  entry: AnalysisEntry | null;
  sources: AnalysisSources;
  onOpenPrediction: (id: string) => void;
  onOpenAssetAnalysis: (id: string) => void;
}

/**
 * L'analyse choisie dans l'historique (EXT-234) : son en-tête (type, origine IA, manuelle ou
 * automatique, instrument et lien vers sa fiche, date de calcul, statut, nature des données), ses
 * actions (rouvrir, rapport PDF quand il existe), puis ses chiffres titrés, lus dans le résumé déjà
 * reçu. Jamais de recommandation ni de cible : seulement ce que le calcul a donné.
 */
export function AnalysisPreview({
  entry,
  sources,
  onOpenPrediction,
  onOpenAssetAnalysis,
}: AnalysisPreviewProps) {
  if (entry === null) {
    return (
      <Card title="Analyse choisie" headingLevel={2}>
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
  return (
    <Card title={entry.title} headingLevel={2}>
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-text">{ANALYSIS_TYPES[entry.type]}</span>
          {origin !== null && (
            <span
              className="inline-flex items-center rounded-full border border-border px-2 py-0.5 text-xs font-medium text-text"
              title={ORIGIN_LABELS[origin].label}
            >
              {ORIGIN_LABELS[origin].badge}
              <span className="sr-only"> : {ORIGIN_LABELS[origin].label}</span>
            </span>
          )}
          {origin !== null && (
            <span aria-hidden="true" className="text-text-muted">
              {ORIGIN_LABELS[origin].label}
            </span>
          )}
          {entry.isSynthetic && <DataBadge kind="synthetic" />}
        </div>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div className="flex flex-col">
            <dt className="text-xs text-text-muted">Instrument</dt>
            <dd className="font-numeric text-text">{entry.instrument ?? "—"}</dd>
          </div>
          <div className="flex flex-col">
            <dt className="text-xs text-text-muted">Calculée le</dt>
            <dd className="font-numeric text-text">{formatDateTime(entry.at)}</dd>
          </div>
          <div className="flex flex-col">
            <dt className="text-xs text-text-muted">Statut</dt>
            <dd className="text-text">
              {ANALYSIS_STATUSES[entry.status]}
              {entry.detail !== null && entry.status !== "DONE" && (
                <span className="block text-xs text-text-muted">{entry.detail}</span>
              )}
            </dd>
          </div>
        </dl>
        <div className="flex flex-wrap gap-2">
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
          {symbol !== null && (
            <Link
              to={`/markets/${encodeURIComponent(symbol)}`}
              className="inline-flex min-h-10 items-center px-2 text-sm font-medium text-accent-text underline-offset-4 hover:underline"
            >
              Fiche de {symbol}
            </Link>
          )}
        </div>
        {groups.length > 0 && (
          // Les groupes titrés côte à côte quand la colonne a la place (requête de conteneur)
          <div className="@container">
            <div className="grid grid-cols-1 gap-4 @lg:grid-cols-2 @3xl:grid-cols-3">
              {groups.map((group) => (
                <section
                  key={group.title}
                  aria-label={group.title}
                  className="flex flex-col gap-2 rounded-card border border-border p-3"
                >
                  <h3 className="text-sm font-medium text-text">{group.title}</h3>
                  <dl className="flex flex-col gap-1 text-sm">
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
        )}
      </div>
    </Card>
  );
}

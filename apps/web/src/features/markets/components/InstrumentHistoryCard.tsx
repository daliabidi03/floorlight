import { ExternalLink } from "lucide-react";

import type { InstrumentDetail } from "@/shared/lib/api/generated/market-engine";
import { formatDate, formatPlainNumber } from "@/shared/i18n/format";
import { Card } from "@/shared/ui/Card";
import { DataBadge, type DataKind } from "@/shared/ui/DataBadge";

import { linkCheckSentence } from "../utils/link-check";

function kindOf(sourceCode: string, isSynthetic: boolean): DataKind {
  if (isSynthetic) {
    return "synthetic";
  }
  return sourceCode === "COMPUTED_FROM_CURVE" ? "computed" : "historical";
}

/**
 * D'où vient l'historique d'un instrument (ADR-035) : la source nommée, la période, le nombre de
 * séances, la dernière mise à jour, et la page officielle où le consulter quand elle existe.
 */
export function InstrumentHistoryCard({
  instrument,
}: {
  instrument: Pick<InstrumentDetail, "history">;
}) {
  const { history } = instrument;
  if (history === null) {
    return (
      <Card title="Historique">
        <p className="text-sm text-text-muted">Pas encore d'historique pour cet instrument.</p>
      </Card>
    );
  }
  const page = history.officialPage;
  return (
    <Card
      title="Historique"
      glossaryCode="price-history"
      actions={<DataBadge kind={kindOf(history.sourceCode, history.isSynthetic)} />}
    >
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="text-text-muted">Source</dt>
        <dd>
          {history.sourceUrl === null ? (
            history.sourceName
          ) : (
            <a
              href={history.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent-text underline"
            >
              {history.sourceName}
              <span className="sr-only"> (nouvel onglet)</span>
            </a>
          )}
        </dd>
        <dt className="text-text-muted">Période</dt>
        <dd>
          du {formatDate(history.firstDay)} au {formatDate(history.lastDay)}
        </dd>
        <dt className="text-text-muted">Séances</dt>
        <dd className="font-numeric">{formatPlainNumber(history.sessions)}</dd>
        {history.updatedAt !== null && (
          <>
            <dt className="text-text-muted">Mise à jour</dt>
            <dd>{formatDate(history.updatedAt)}</dd>
          </>
        )}
      </dl>
      {page === null ? (
        <p className="mt-3 text-sm text-text-muted">
          Aucune page officielle ne publie cet historique.
        </p>
      ) : (
        <p className="mt-3 flex flex-col gap-0.5 text-sm">
          <a
            href={page.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-accent-text underline"
          >
            {page.label}
            <ExternalLink size={14} aria-hidden="true" />
            <span className="sr-only"> (nouvel onglet)</span>
          </a>
          <span className="text-xs text-text-muted">{linkCheckSentence(page)}</span>
        </p>
      )}
    </Card>
  );
}

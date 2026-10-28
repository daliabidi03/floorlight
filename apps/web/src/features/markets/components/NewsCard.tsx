import { ExternalLink } from "lucide-react";

import { formatDateTime } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useNews } from "../hooks/useNews";
import { SourcesLine } from "./SourcesLine";

interface NewsCardProps {
  title: string;
  description: string;
  /** Instrument dont on veut les actualités ; toutes les actualités sinon. */
  symbol?: string;
}

/**
 * Fil d'actualités (UI-06, OBJ-03) : titres, éditeurs et dates, avec un lien vers l'article
 * d'origine. Le texte des articles n'est jamais repris (CLAUDE.md §10).
 */
export function NewsCard({ title, description, symbol }: NewsCardProps) {
  const news = useNews(symbol);
  const timezone = usePreferencesStore((state) => state.timezone);
  const problem = news.error === null ? null : toProblem(news.error);
  return (
    <Card title={title} description={description}>
      {news.isLoading && problem === null && (
        <div aria-busy="true">
          <Skeleton className="h-40 w-full" />
        </div>
      )}
      {problem !== null && (
        <ErrorState
          title="Actualités indisponibles"
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={news.retry}
        />
      )}
      {!news.isLoading && problem === null && news.articles.length === 0 && (
        <EmptyState
          title="Aucune actualité pour l'instant"
          description="Les flux sont lus toutes les 15 minutes : les titres apparaîtront après la prochaine collecte."
        />
      )}
      {news.articles.length > 0 && (
        <>
          <ul aria-label={title} className="flex flex-col divide-y divide-border">
            {news.articles.map((article) => (
              <li key={article.link} className="py-3 first:pt-0">
                <a
                  href={article.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  lang={article.language}
                  className="inline-flex items-start gap-1 font-medium text-text underline-offset-4 hover:underline"
                >
                  {article.title}
                  <ExternalLink size={14} aria-hidden="true" className="mt-1 shrink-0" />
                  <span className="sr-only"> (nouvel onglet)</span>
                </a>
                <p className="mt-1 text-xs text-text-muted">
                  {article.publisher} · {formatDateTime(article.publishedAt, timezone)}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-text-muted">
            Titres et liens vers les articles d'origine, en anglais ; Floorlight n'en garde pas le
            texte. Flux lus toutes les 15 minutes
            {news.lastCollectedAt !== null &&
              `, dernière lecture le ${formatDateTime(news.lastCollectedAt, timezone)}`}
            .
          </p>
          <SourcesLine sources={news.sources} timezone={timezone} />
        </>
      )}
    </Card>
  );
}

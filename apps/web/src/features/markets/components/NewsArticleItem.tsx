import { ExternalLink } from "lucide-react";

import { formatDateTime } from "@/shared/i18n/format";
import type { NewsArticleResponse } from "@/shared/lib/api/generated/market-engine";

import { languageLabel, NEWS_THEME_LABELS } from "../utils/news";

/**
 * Un titre d'actualité (UI-06, ADR-011) : lien vers l'article d'origine, dans sa langue, avec la
 * mention exigée par l'éditeur, la date et le thème. Le texte de l'article n'est jamais repris.
 */
export function NewsArticleItem({
  article,
  timezone,
  concerns = [],
}: {
  article: NewsArticleResponse;
  timezone: string;
  /** Les positions détenues que ce titre concerne (tableau de bord). */
  concerns?: string[];
}) {
  return (
    <li className="py-3 first:pt-0">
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
      <p className="mt-1 flex flex-wrap items-center gap-x-1 gap-y-1 text-xs text-text-muted">
        {concerns.length > 0 && (
          <span className="mr-1 inline-flex gap-1">
            <span className="sr-only">Concerne :</span>
            {concerns.map((symbol) => (
              <span
                key={symbol}
                className="rounded-field border border-border px-1.5 font-numeric text-text"
              >
                {symbol}
              </span>
            ))}
          </span>
        )}
        {article.attribution} · {formatDateTime(article.publishedAt, timezone)} ·{" "}
        {NEWS_THEME_LABELS[article.theme]} · en {languageLabel(article.language)}
      </p>
    </li>
  );
}

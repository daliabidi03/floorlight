import { ExternalLink } from "lucide-react";
import { Link } from "react-router";

import { formatDateTime } from "@/shared/i18n/format";
import type { NewsArticleResponse } from "@/shared/lib/api/generated/market-engine";

import { languageLabel, NEWS_THEME_LABELS } from "../utils/news";

/**
 * Un titre d'actualité (UI-06, ADR-011) : lien vers l'article d'origine, dans sa langue, avec la
 * mention exigée par l'éditeur, la date et le thème. Le texte de l'article n'est jamais repris.
 * Les instruments qu'il concerne mènent à leur fiche (ADR-022 D10).
 */
export function NewsArticleItem({
  article,
  timezone,
  concerns = [],
  isCompact = false,
}: {
  article: NewsArticleResponse;
  timezone: string;
  /** Les positions détenues que ce titre concerne (tableau de bord) ; sinon, ceux qu'il cite. */
  concerns?: string[];
  /**
   * Au tableau de bord (EXT-134) : l'éditeur et l'heure seulement ; le thème et la langue restent
   * sur la page des actualités. La mention de l'éditeur, exigée, ne part jamais.
   */
  isCompact?: boolean;
}) {
  const cited = concerns.length > 0 ? concerns : article.symbols;
  return (
    <li className="py-3 first:pt-0">
      <a
        href={article.link}
        target="_blank"
        rel="noopener noreferrer"
        lang={article.language}
        className="inline-flex items-start gap-1 font-medium text-text underline-offset-4 hover:underline"
      >
        <span data-external-title="">{article.title}</span>
        <ExternalLink size={14} aria-hidden="true" className="mt-1 shrink-0" />
        <span className="sr-only"> (nouvel onglet)</span>
      </a>
      <p className="mt-1 flex flex-wrap items-center gap-x-1 gap-y-1 text-xs text-text-muted">
        {cited.length > 0 && (
          <span className="mr-1 inline-flex flex-wrap gap-1">
            <span className="sr-only">Concerne :</span>
            {cited.map((symbol) => (
              <Link
                key={symbol}
                to={`/markets/${encodeURIComponent(symbol)}`}
                className="rounded-field border border-border px-1.5 font-numeric text-text hover:border-accent hover:text-accent-text"
              >
                {symbol}
              </Link>
            ))}
          </span>
        )}
        {article.attribution} · {formatDateTime(article.publishedAt, timezone)}
        {!isCompact && (
          <>
            {" "}
            · {NEWS_THEME_LABELS[article.theme]} · en {languageLabel(article.language)}
          </>
        )}
      </p>
    </li>
  );
}

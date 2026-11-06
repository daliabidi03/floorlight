import { formatDate } from "@/shared/i18n/format";
import type {
  AnalysedArticleResponse,
  AnalysedArticleResponseLabel,
} from "@/shared/lib/api/generated/ai-service";
import { classNames } from "@/shared/lib/class-names";

import { formatSentiment, SENTIMENT_LABELS } from "../utils/sentiment-text";
import { TitleExplanationModal } from "./TitleExplanationModal";

const TONE_CLASSES: Record<AnalysedArticleResponseLabel, string> = {
  positive: "text-gain-text",
  neutral: "text-text-muted",
  negative: "text-loss-text",
};

/** Les derniers titres et leur ton : une ligne par titre, aussi courte sur téléphone. */
export function SentimentArticleList({ articles }: { articles: AnalysedArticleResponse[] }) {
  return (
    <ul aria-label="Derniers titres analysés" className="divide-y divide-border">
      {articles.map((article) => (
        <li
          key={article.articleId}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1 py-3"
        >
          <a
            href={article.link}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-text underline-offset-4 hover:underline"
          >
            {article.title}
          </a>
          <p className={classNames("text-right text-sm", TONE_CLASSES[article.label])}>
            {SENTIMENT_LABELS[article.label]}{" "}
            <span className="font-numeric">{formatSentiment(article.score)}</span>
          </p>
          <p className="text-xs text-text-muted">
            {article.publisher}, {formatDate(article.publishedAt)}
          </p>
          <div className="justify-self-end">
            <TitleExplanationModal article={article} />
          </div>
        </li>
      ))}
    </ul>
  );
}

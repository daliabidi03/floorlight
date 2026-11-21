import { NewsArticleItem } from "@/features/markets/components/NewsArticleItem";
import { useNews } from "@/features/markets/hooks/useNews";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

/** Les derniers titres des sources suivies, avec leur éditeur et leur date (lus toutes les 15 min). */
export function LatestHeadlines({
  count,
  isCacheFirst = false,
}: {
  count: number;
  /** À côté du fil complet (Marchés, EXT-226) : les titres déjà lus servent, sans nouvel appel. */
  isCacheFirst?: boolean;
}) {
  const news = useNews(undefined, undefined, isCacheFirst);
  const timezone = usePreferencesStore((state) => state.timezone);
  if (news.isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }
  if (news.error !== null) {
    return <ErrorState message="Les actualités n'ont pas pu être lues." onRetry={news.retry} />;
  }
  if (news.articles.length === 0) {
    return (
      <EmptyState
        title="Aucune actualité pour l'instant"
        description="Les flux sont lus toutes les 15 minutes : les titres apparaîtront après la prochaine collecte."
      />
    );
  }
  return (
    <ul aria-label="Derniers titres" className="flex flex-col divide-y divide-border">
      {news.articles.slice(0, count).map((article) => (
        <NewsArticleItem key={article.link} article={article} timezone={timezone} isCompact />
      ))}
    </ul>
  );
}

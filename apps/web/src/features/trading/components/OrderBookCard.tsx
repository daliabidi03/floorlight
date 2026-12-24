import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useOrderBook } from "../hooks/useOrderBook";
import { bookTakeaway } from "../utils/order-book";
import { BookSession } from "./BookSession";
import { BookSpreadStrip } from "./BookSpreadStrip";
import { DepthChart } from "./DepthChart";
import { OrderBookLadder } from "./OrderBookLadder";
import { RecentMinutesTable } from "./RecentMinutesTable";

/**
 * Le carnet d'ordres de l'instrument choisi (EXT-75) : simulé autour du dernier prix avec le modèle
 * qui exécute les ordres (F-TRD-14), la fourchette en direct, la profondeur, la séance et ses
 * dernières minutes. Les vrais carnets sont payants : il porte le badge « Simulé ».
 */
export function OrderBookCard({ symbol }: { symbol: string }) {
  const { book, isLoading, problem, retry } = useOrderBook(symbol);
  return (
    <Card
      title="Carnet d'ordres"
      glossaryCode="order-book"
      hasSingleBubble
      description="Simulé autour du dernier prix avec le modèle qui exécute vos ordres : chaque prix montre ce que vous pourriez échanger jusqu'à lui."
      actions={<DataBadge kind="simulated" />}
    >
      {isLoading && <Skeleton className="h-[30rem] w-full" />}
      {problem !== null && book === null && (
        <ErrorState
          title="Carnet indisponible"
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {book !== null && (
        <div className="flex flex-col gap-5">
          <BookSpreadStrip book={book} />
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <OrderBookLadder book={book} />
            <div className="flex flex-col gap-5">
              <DepthChart book={book} />
              <BookSession book={book} />
            </div>
          </div>
          <TakeawayLine>{bookTakeaway(book)}</TakeawayLine>
          {book.minutes.length > 0 && (
            <FoldedPanel title="Dernières minutes de cotation">
              <RecentMinutesTable book={book} />
            </FoldedPanel>
          )}
        </div>
      )}
    </Card>
  );
}

import { type ReactNode, useState } from "react";

import type { AiGuideResponse } from "@/shared/lib/api/generated/ai-service";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useAiGuide } from "../hooks/useAiGuide";

/**
 * Un volet replié qui lit le guide de l'IA à sa première ouverture (EXT-73) : simple à l'écran,
 * détaillé dans le fond.
 */
export function GuideDetails({
  summary,
  children,
}: {
  summary: string;
  children: (guide: AiGuideResponse) => ReactNode;
}) {
  const [isOpened, setIsOpened] = useState(false);
  const { guide, isLoading, problem, retry } = useAiGuide({ isEnabled: isOpened });
  return (
    <details
      className="rounded-card surface-glass border p-4"
      onToggle={(event) => {
        if (event.currentTarget.open) setIsOpened(true);
      }}
    >
      <summary className="cursor-pointer font-medium text-text">{summary}</summary>
      <div className="mt-4 flex flex-col gap-5">
        {isLoading && <Skeleton className="h-48 w-full" />}
        {problem !== null && (
          <ErrorState
            title="Guide indisponible"
            message={problem.detail}
            correlationId={problem.correlationId}
            onRetry={retry}
          />
        )}
        {guide !== null && children(guide)}
      </div>
    </details>
  );
}

import { Archive, Plus } from "lucide-react";
import { useState } from "react";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { countOf, formatDateTime } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useHomework, useHomeworkChanges } from "../hooks/useHomework";
import { HomeworkEditorModal } from "./HomeworkEditorModal";
import { HomeworkResults } from "./HomeworkResults";

/**
 * Les devoirs de la classe (EXT-244), dans le Suivi des apprenants : en donner un, lire les notes que
 * les quiz ont calculées, l'archiver.
 */
export function HomeworkManager({ includeTrialAccounts }: { includeTrialAccounts: boolean }) {
  const { hasPermission } = useCurrentUser();
  const canGive = hasPermission("learning_content:manage");
  const timezone = usePreferencesStore((state) => state.timezone);
  const { homework, error, retry } = useHomework();
  const [isEditing, setIsEditing] = useState(false);
  const changes = useHomeworkChanges(() => {
    setIsEditing(false);
  });
  return (
    <section
      aria-labelledby="devoirs-titre"
      className="flex flex-col gap-4 rounded-card border border-border bg-surface-1 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="devoirs-titre" className="text-lg font-semibold text-text">
          Devoirs
        </h2>
        {canGive && (
          <Button
            variant="secondary"
            icon={<Plus size={16} aria-hidden="true" />}
            onClick={() => {
              changes.resetGive();
              setIsEditing(true);
            }}
          >
            Donner un devoir
          </Button>
        )}
      </div>
      {changes.archiveProblem !== null && (
        <Notice tone="warning" title="Archivage impossible">
          {changes.archiveProblem}
        </Notice>
      )}
      {error !== null && <ErrorState message={toProblem(error).detail} onRetry={retry} />}
      {error === null && homework === null && <Skeleton className="h-16 w-full" />}
      {homework?.length === 0 && (
        <EmptyState
          isCompact
          title="Aucun devoir en cours"
          description="Choisissez des leçons et une date : les quiz se corrigent seuls."
        />
      )}
      {homework?.map((item) => (
        <FoldedPanel
          key={item.id}
          mountsOnOpen
          title={`${item.title} · ${countOf(item.lessons.length, "leçon", "leçons")} · avant le ${formatDateTime(item.dueAt, timezone)}`}
        >
          <div className="flex flex-col gap-3">
            <HomeworkResults
              homeworkId={item.id}
              title={item.title}
              lessonCount={item.lessons.length}
              includeTrialAccounts={includeTrialAccounts}
            />
            {canGive && (
              <div>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Archive size={16} aria-hidden="true" />}
                  disabled={changes.isArchiving}
                  onClick={() => {
                    changes.archive(item.id);
                  }}
                >
                  Archiver ce devoir
                </Button>
              </div>
            )}
          </div>
        </FoldedPanel>
      ))}
      {isEditing && (
        <HomeworkEditorModal
          onClose={() => {
            setIsEditing(false);
          }}
          onGive={changes.give}
          isGiving={changes.isGiving}
          problem={changes.giveProblem}
        />
      )}
    </section>
  );
}

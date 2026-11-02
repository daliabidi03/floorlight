import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link } from "react-router";

import type { LessonOutlineResponse } from "@/shared/lib/api/generated/core-api";
import { lessonPath } from "@/shared/lib/academy-links";

interface LessonNavigationProps {
  courseTitle: string;
  previous: LessonOutlineResponse | null;
  next: LessonOutlineResponse | null;
}

/** Leçon précédente et suivante du parcours ; au bout, le retour à l'Académie. */
export function LessonNavigation({ courseTitle, previous, next }: LessonNavigationProps) {
  return (
    <nav aria-label={`Parcours ${courseTitle}`} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {previous === null ? (
        <span />
      ) : (
        <Link
          to={lessonPath(previous.slug)}
          className="flex flex-col gap-1 rounded-card border border-border p-4 hover:border-text-muted"
        >
          <span className="inline-flex items-center gap-1 text-sm text-text-muted">
            <ArrowLeft size={16} aria-hidden="true" />
            Leçon précédente
          </span>{" "}
          <span className="font-medium text-text">{previous.title}</span>
        </Link>
      )}
      {next === null ? (
        <Link
          to="/academy"
          className="flex flex-col gap-1 rounded-card border border-border p-4 text-right hover:border-text-muted"
        >
          <span className="inline-flex items-center justify-end gap-1 text-sm text-text-muted">
            Parcours terminé
            <ArrowRight size={16} aria-hidden="true" />
          </span>{" "}
          <span className="font-medium text-text">Retour à l'Académie</span>
        </Link>
      ) : (
        <Link
          to={lessonPath(next.slug)}
          className="flex flex-col gap-1 rounded-card border border-border p-4 text-right hover:border-text-muted"
        >
          <span className="inline-flex items-center justify-end gap-1 text-sm text-text-muted">
            Leçon suivante
            <ArrowRight size={16} aria-hidden="true" />
          </span>{" "}
          <span className="font-medium text-text">{next.title}</span>
        </Link>
      )}
    </nav>
  );
}

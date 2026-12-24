import { ArrowRight, Clock } from "lucide-react";
import { Link } from "react-router";

import { durationText } from "@/features/academy/utils/academy-text";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useSampleLesson } from "../hooks/useSampleLesson";

const PHOTO = "/media/accueil/bibliotheque";

/**
 * La leçon d'exemple, annoncée sur Apprendre (EXT-97) : son titre, son résumé et sa durée, lus
 * dans l'API, et le lien pour la lire sans compte.
 */
export function SampleLessonCard() {
  const { lesson, hasError, retry } = useSampleLesson();
  if (hasError) {
    return <ErrorState message="La leçon d'exemple n'a pas pu être lue." onRetry={retry} />;
  }
  if (lesson === null) {
    return <Skeleton className="h-64 w-full" />;
  }
  return (
    <Link
      to="/learn/lecon-exemple"
      className="group grid grid-cols-1 gap-6 rounded-card border border-border bg-surface-1 p-4 hover:border-text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:items-center"
    >
      <picture>
        <source
          type="image/avif"
          srcSet={`${PHOTO}-720.avif 720w, ${PHOTO}-1280.avif 1280w`}
          sizes="(min-width: 768px) 38vw, 90vw"
        />
        <img
          src={`${PHOTO}-720.webp`}
          alt="La salle de lecture ronde de la bibliothèque centrale de Liverpool, sous sa coupole"
          width={720}
          height={540}
          loading="lazy"
          decoding="async"
          className="aspect-[4/3] w-full rounded-field object-cover"
        />
      </picture>
      <span className="flex flex-col gap-3 md:pr-4">
        <span className="text-sm text-accent-text">{lesson.courseTitle}</span>
        <span className="font-display text-3xl leading-tight">{lesson.title}</span>
        <span className="text-text-muted">{lesson.summary}</span>
        <span className="flex items-center justify-between gap-4 text-sm">
          <span className="inline-flex items-center gap-1.5 text-text-muted">
            <Clock size={14} aria-hidden="true" />
            {durationText(lesson.durationMinutes)}
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-accent-text">
            Lire la leçon
            <ArrowRight
              aria-hidden="true"
              className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
            />
          </span>
        </span>
      </span>
    </Link>
  );
}

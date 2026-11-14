import { Clock } from "lucide-react";
import { Fragment } from "react";

import { LessonDiagram } from "@/features/academy/components/diagrams/LessonDiagram";
import { LessonSection } from "@/features/academy/components/LessonSection";
import { durationText } from "@/features/academy/utils/academy-text";
import { BackLink } from "@/shared/ui/BackLink";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useSampleLesson } from "../hooks/useSampleLesson";

/** La fin de la leçon d'exemple : le quiz, les exercices et la progression demandent un compte. */
const SIGN_UP_STEPS = 1;

/**
 * La leçon d'exemple d'Apprendre (EXT-97) : une vraie leçon de l'Académie, lue sans compte, avec
 * ses sections et son schéma. Le quiz, les exercices et la progression sont personnels : un compte
 * gratuit les ouvre, à la fin.
 */
export function SampleLessonPage() {
  const { lesson, hasError, retry } = useSampleLesson();
  return (
    // Le premier écran est réservé : pendant la lecture de la leçon, le pied de page n'y monte pas
    // pour en être chassé à son arrivée (décalage relevé par la série réelle du 14/11/2026)
    <div className="public-frame flex min-h-[100svh] flex-col gap-10 py-10 md:py-14">
      <BackLink to="/learn" label="Apprendre" />
      {lesson === null && hasError && (
        <ErrorState message="La leçon d'exemple n'a pas pu être lue." onRetry={retry} />
      )}
      {lesson === null && !hasError && (
        <div aria-busy="true" className="flex max-w-prose flex-col gap-4">
          <Skeleton className="h-12 w-3/4" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      )}
      {lesson !== null && (
        <>
          <PageHeader
            isEntityTitle
            title={lesson.title}
            description={lesson.summary}
            purpose="Lire une vraie leçon de l'Académie, sans compte."
          />
          <p className="-mt-6 flex items-center gap-2 text-sm text-text-muted">
            <span className="text-accent-text">{lesson.courseTitle}</span>
            <span aria-hidden="true">·</span>
            <Clock size={14} aria-hidden="true" />
            {durationText(lesson.durationMinutes)}
          </p>
          <div className="flex max-w-prose flex-col gap-8">
            {lesson.sections.map((section, index) => (
              <Fragment key={section.heading}>
                <LessonSection
                  section={section}
                  anchor={`section-${String(index + 1)}`}
                  step={index + 1}
                  stepCount={lesson.sections.length + SIGN_UP_STEPS}
                />
                {index === 0 && <LessonDiagram diagram={lesson.diagram} />}
              </Fragment>
            ))}
          </div>
          <section
            aria-labelledby="suite"
            className="flex max-w-prose flex-col items-start gap-4 border-t border-border pt-8"
          >
            <h2 id="suite" className="font-display text-3xl font-normal">
              La suite, avec un compte
            </h2>
            <p className="text-text-muted">
              Le quiz, l'exercice dans le simulateur et votre progression, leçon par leçon.
            </p>
            <ButtonLink to="/register">Commencer gratuitement</ButtonLink>
          </section>
        </>
      )}
    </div>
  );
}

import { ArrowLeft, CheckCircle2, Clock, Play } from "lucide-react";
import { Link, useParams } from "react-router";

import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import { toProblem } from "@/shared/lib/api/problem";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useLesson } from "../hooks/useLesson";
import { useMarkLessonRead } from "../hooks/useMarkLessonRead";
import { durationText, positionText } from "../utils/academy-text";
import { LessonDiagram } from "./diagrams/LessonDiagram";
import { LessonBlockView } from "./LessonBlockView";
import { LessonExercises } from "./LessonExercises";
import { LessonKeyword } from "./LessonKeyword";
import { LessonNavigation } from "./LessonNavigation";
import { LessonQuiz } from "./LessonQuiz";

const NOT_FOUND = 404;

/**
 * Une leçon de l'Académie (FOR-01, FOR-02, CTX-03) : ce qu'on saura faire, le texte en sections,
 * le schéma interactif, le quiz (FOR-08), les exercices pratiques (FOR-03), « Essayer dans le
 * simulateur », les mots du glossaire, puis la leçon suivante. L'ouvrir compte comme une lecture
 * (FOR-07).
 */
export function LessonPage() {
  const { slug = "" } = useParams();
  const { lesson, isLoading, error, retry } = useLesson(slug);
  const problem = error === null ? null : toProblem(error);
  useMarkLessonRead(slug, lesson !== null);
  return (
    <div className="flex flex-col gap-8">
      <Link
        to="/academy"
        className="inline-flex w-fit items-center gap-1 text-sm text-text-muted hover:text-text"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Académie
      </Link>
      {isLoading && (
        <div aria-busy="true" className="flex flex-col gap-4">
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      )}
      {problem?.status === NOT_FOUND && (
        <EmptyState
          title="Leçon introuvable"
          description={`${problem.detail} Choisissez-en une dans l'Académie.`}
          action={
            <Link to="/academy" className="font-medium text-accent-text underline">
              Voir les parcours
            </Link>
          }
        />
      )}
      {problem !== null && problem.status !== NOT_FOUND && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {lesson !== null && (
        <>
          <header className="flex max-w-prose flex-col gap-3">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-text-muted">
              <span className="font-medium text-accent-text">{lesson.courseTitle}</span>
              <span aria-hidden="true">·</span>
              <span>{positionText(lesson.position, lesson.lessonCount)}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Clock size={14} aria-hidden="true" />
                {durationText(lesson.durationMinutes)}
              </span>
              {lesson.assetClass !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Fiche · {ASSET_CLASS_LABELS[lesson.assetClass].plural}</span>
                </>
              )}
            </p>
            <h1 className="text-3xl font-semibold text-text">{lesson.title}</h1>
            <p className="text-lg text-text-muted">{lesson.summary}</p>
          </header>
          <section aria-labelledby="competences" className="flex flex-col gap-2">
            <h2 id="competences" className="text-base font-semibold text-text">
              À la fin de cette leçon, vous saurez
            </h2>
            <ul className="flex flex-col gap-1.5">
              {lesson.skills.map((skill) => (
                <li key={skill} className="flex items-start gap-2 text-text">
                  <CheckCircle2
                    size={18}
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-gain-text"
                  />
                  {skill}
                </li>
              ))}
            </ul>
          </section>
          {lesson.sections.map((section) => (
            <section key={section.heading} className="flex flex-col gap-3">
              <h2 className="text-xl font-semibold text-text">{section.heading}</h2>
              {section.blocks.map((block, index) => (
                <LessonBlockView key={`${block.kind}-${String(index)}`} block={block} />
              ))}
            </section>
          ))}
          <LessonDiagram key={lesson.slug} diagram={lesson.diagram} />
          <LessonQuiz key={`quiz-${lesson.slug}`} slug={lesson.slug} />
          <LessonExercises slug={lesson.slug} />
          <section
            aria-labelledby="essayer"
            className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-accent/40 bg-surface-1 p-5"
          >
            <div className="flex flex-col gap-1">
              <h2 id="essayer" className="text-base font-semibold text-text">
                Essayer dans le simulateur
              </h2>
              <p className="text-sm text-text-muted">
                Avec de l'argent virtuel, sur les vrais écrans de Floorlight.
              </p>
            </div>
            <ButtonLink to={lesson.simulatorLink.path} icon={<Play size={16} aria-hidden="true" />}>
              {lesson.simulatorLink.label}
            </ButtonLink>
          </section>
          <section aria-labelledby="mots-du-glossaire" className="flex flex-col gap-3">
            <h2 id="mots-du-glossaire" className="text-base font-semibold text-text">
              Les mots de la leçon
            </h2>
            <ul className="flex flex-wrap gap-2">
              {lesson.glossaryCodes.map((code) => (
                <LessonKeyword key={code} code={code} />
              ))}
            </ul>
          </section>
          <LessonNavigation
            courseTitle={lesson.courseTitle}
            previous={lesson.previous}
            next={lesson.next}
          />
        </>
      )}
    </div>
  );
}

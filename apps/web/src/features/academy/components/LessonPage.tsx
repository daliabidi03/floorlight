import { CheckCircle2, Clock, Play } from "lucide-react";
import { Fragment, type ReactNode, useContext } from "react";
import { Link, useParams } from "react-router";

import { useCanOpen } from "@/features/auth/hooks/useCanOpen";
import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import { BackLink } from "@/shared/ui/BackLink";
import { toProblem } from "@/shared/lib/api/problem";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { EmptyState } from "@/shared/ui/EmptyState";
import { FrenchText } from "@/shared/ui/FrenchText";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useLesson } from "../hooks/useLesson";
import { useMarkLessonRead } from "../hooks/useMarkLessonRead";
import { durationText, positionText } from "../utils/academy-text";
import { LessonDiagram } from "./diagrams/LessonDiagram";
import { LessonExercises } from "./LessonExercises";
import { LessonKeyword } from "./LessonKeyword";
import { lessonImageOf } from "../utils/lesson-reading";
import { LessonNavigation } from "./LessonNavigation";
import { type PlanStep, LessonPlan } from "./LessonPlan";
import { LessonQuiz } from "./LessonQuiz";
import { LessonSection } from "./LessonSection";
import { useElementWidth } from "@/shared/lib/use-element-width";
import { BANNER_MIN_HEADER_WIDTH, BannerImage } from "@/shared/ui/PageBanner";
import { PageDetails } from "@/shared/ui/PageDetails";
import { PageAssistantContext } from "@/shared/ui/page-assistant";
import { PagePurpose } from "@/shared/ui/PagePurpose";

const NOT_FOUND = 404;
const DIAGRAM_ANCHOR = "schema";
// L'essentiel, puis les sections ; le schéma (après la première), le quiz et la pratique s'y ajoutent
const FIXED_STEPS = 4;

/** Le rang d'une section dans le plan : 2 pour la première, puis après le schéma. */
function sectionStep(index: number): number {
  const essentials = 1;
  const diagram = index === 0 ? 0 : 1;
  return essentials + index + 1 + diagram;
}

function sectionAnchor(index: number): string {
  return `section-${String(index + 1)}`;
}

/** Le plan : l'essentiel, chaque section (le schéma après la première), le quiz, la pratique. */
function planOf(headings: string[]): PlanStep[] {
  const sections = headings.map((heading, index) => ({
    title: heading,
    anchor: sectionAnchor(index),
  }));
  return [
    { title: "L'essentiel", anchor: "competences" },
    ...sections.slice(0, 1),
    { title: "Le schéma à manipuler", anchor: DIAGRAM_ANCHOR },
    ...sections.slice(1),
    { title: "Le quiz", anchor: "quiz-de-la-lecon" },
    { title: "À vous", anchor: "essayer" },
  ];
}

/**
 * Une leçon de l'Académie (FOR-01, FOR-02, CTX-03) : ce qu'on saura faire, le texte en sections,
 * le schéma interactif, le quiz (FOR-08), les exercices pratiques (FOR-03), « Essayer dans le
 * simulateur », les mots du glossaire, puis la leçon suivante. L'ouvrir compte comme une lecture
 * (FOR-07).
 */
/**
 * L'en-tête d'une leçon et son image à côté du titre, si la rangée a la place (EXT-112) : monté
 * avec l'en-tête, pour mesurer la rangée une fois la leçon lue.
 */
function LessonHeaderRow({ slug, children }: { slug: string; children: ReactNode }) {
  const [row, width] = useElementWidth<HTMLDivElement>(0);
  return (
    // group/header : avec l'image, la vignette de la ligne d'objectif se cache (PurposeLine)
    <div ref={row} className="group/header flex items-start justify-between gap-10">
      {children}
      {width >= BANNER_MIN_HEADER_WIDTH && <BannerImage image={lessonImageOf(slug)} />}
    </div>
  );
}

export function LessonPage() {
  const { slug = "" } = useParams();
  const { lesson, isLoading, error, retry } = useLesson(slug);
  const problem = error === null ? null : toProblem(error);
  useMarkLessonRead(slug, lesson !== null);
  const assistant = useContext(PageAssistantContext);
  // L'essai dans le simulateur n'est proposé qu'au rôle qui ouvre cet écran (EXT-121)
  const canOpen = useCanOpen();
  return (
    <div className="flex flex-col gap-8">
      <BackLink to="/academy" label="Académie" />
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
          <LessonHeaderRow slug={lesson.slug}>
            <header data-page-header="" className="flex max-w-prose flex-col gap-3">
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
              <div className="flex items-start gap-1">
                <h1
                  data-entity-title=""
                  className="text-xl font-semibold text-balance text-text sm:text-3xl"
                >
                  <FrenchText>{lesson.title}</FrenchText>
                </h1>
                {/* Le résumé de la leçon derrière ⓘ : le premier écran va à l'essentiel (EXT-87) */}
                <PageDetails topic={lesson.title}>{lesson.summary}</PageDetails>
              </div>
              {/* L'objectif, puis le bouton qui ouvre Dali sur cette leçon (EXT-119), comme PageHeader */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <PagePurpose />
                {assistant}
              </div>
            </header>
          </LessonHeaderRow>
          <section
            id="competences"
            aria-labelledby="competences-titre"
            className="flex scroll-mt-24 flex-col gap-2"
          >
            <h2 id="competences-titre" className="text-base font-semibold text-text">
              Vous saurez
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
          <LessonPlan steps={planOf(lesson.sections.map((section) => section.heading))} />
          {lesson.sections.map((section, index) => (
            <Fragment key={section.heading}>
              <LessonSection
                section={section}
                anchor={sectionAnchor(index)}
                step={sectionStep(index)}
                stepCount={lesson.sections.length + FIXED_STEPS}
              />
              {/* Le schéma vient tôt : après la première section, on manipule */}
              {index === 0 && (
                <div id={DIAGRAM_ANCHOR} className="scroll-mt-24">
                  <LessonDiagram key={lesson.slug} diagram={lesson.diagram} />
                </div>
              )}
            </Fragment>
          ))}
          <LessonQuiz key={`quiz-${lesson.slug}`} slug={lesson.slug} />
          <LessonExercises slug={lesson.slug} />
          {canOpen(lesson.simulatorLink.path) && (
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
              <ButtonLink
                to={lesson.simulatorLink.path}
                icon={<Play size={16} aria-hidden="true" />}
              >
                {lesson.simulatorLink.label}
              </ButtonLink>
            </section>
          )}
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

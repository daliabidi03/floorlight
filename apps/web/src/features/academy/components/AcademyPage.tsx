import { Gamepad2, GraduationCap, Trophy } from "lucide-react";
import { useSearchParams } from "react-router";

import { useCanOpen } from "@/features/auth/hooks/useCanOpen";
import { toProblem } from "@/shared/lib/api/problem";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";
import { Skeleton } from "@/shared/ui/Skeleton";
import { Tabs } from "@/shared/ui/Tabs";
import { WorkspaceHeader } from "@/shared/ui/WorkspaceHeader";

import { useCourses } from "../hooks/useCourses";
import { useLearningProgress } from "../hooks/useLearningProgress";
import { type CourseLevelCode, LEVEL_SLUGS, levelOfSlug, passedText } from "../utils/academy-text";
import { lessonStateOf, overallProgressOf } from "../utils/lesson-state";
import { LEVEL_LABELS, recommendedStep } from "../utils/next-step";
import { AcademyAside } from "./AcademyAside";
import { AssetClassSheets } from "./AssetClassSheets";
import { HowToLearn } from "./HowToLearn";
import { CourseCard } from "./CourseCard";
import { LevelOverview } from "./LevelOverview";
import { MyHomework } from "./MyHomework";
import { NextStepCard } from "./NextStepCard";
import { NextStepCardPlaceholder } from "./NextStepCardPlaceholder";

const SKELETON_COURSES = 3;
/** Le parcours ouvert dans l'adresse : /academy?parcours=avance. */
const COURSE_PARAM = "parcours";
const LESSONS_ANCHOR = "lecons-des-parcours";

/**
 * Académie (FOR-00, FOR-01, FOR-02, ADR-023, EXT-239) : d'abord où j'en suis et la leçon à
 * reprendre, puis les trois parcours côte à côte, leurs leçons en onglets (l'évaluation finale au
 * bout) et les fiches des classes d'actifs ; l'aide et les autres espaces de la formation (Salle
 * des jeux et Arène comprises, pour qui peut les ouvrir) à côté.
 */
export function AcademyPage() {
  const canOpen = useCanOpen();
  const { courses, isLoading, error, retry } = useCourses();
  // La progression enrichit les parcours ; sans elle, ils restent lisibles
  const { progress, isLoading: isProgressLoading } = useLearningProgress();
  const isContentPending =
    isLoading || (courses !== null && courses.length > 0 && isProgressLoading);
  const [params, setParams] = useSearchParams();
  // La prochaine étape suit la progression ; sans elle (chargement, erreur), le début du premier parcours
  const recommended = courses === null ? null : recommendedStep(courses, progress?.courses ?? null);
  const progressOf = (level: CourseLevelCode) =>
    progress?.courses.find((item) => item.level === level) ?? null;
  const lessonProgress = progress?.courses.flatMap((course) => course.lessons) ?? null;
  const sheets = (courses ?? [])
    .flatMap((course) => course.lessons)
    .filter((lesson) => lesson.assetClass !== null);
  const overall = progress === null ? null : overallProgressOf(progress.courses);
  // L'onglet ouvert : celui de l'adresse, sinon le parcours conseillé, sinon le premier
  const selectedLevel: CourseLevelCode =
    levelOfSlug(params.get(COURSE_PARAM) ?? "") ??
    recommended?.course.level ??
    courses?.[0]?.level ??
    "BEGINNER";
  const selectLevel = (level: CourseLevelCode) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set(COURSE_PARAM, LEVEL_SLUGS[level]);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  };
  return (
    <div className="flex flex-col gap-6">
      <WorkspaceHeader
        trail={[{ label: "Formation" }, { label: "Académie" }]}
        icon={<GraduationCap size={30} />}
        iconTone="info"
        title="Académie Floorlight"
        description="Apprenez la finance de marché, étape par étape : une leçon courte, un schéma, un quiz corrigé."
        badges={
          // La progression générale : la somme des parcours, sans moyenne inventée (FOR-07)
          // Sa place est gardée pendant le chargement : l'en-tête ne pousse pas la page en
          // s'allongeant (décalage de 0,35 mesuré au téléphone, EXT-239)
          isProgressLoading ? (
            <Skeleton className="h-6 w-44 rounded-full" />
          ) : overall !== null && overall.lessons > 0 ? (
            <span className="rounded-full border border-border px-2.5 py-0.5 text-xs text-text-muted">
              {passedText(overall.passedLessons, overall.lessons)}
            </span>
          ) : undefined
        }
        actions={
          // La Salle des jeux est pour qui joue (EXT-123) ; l'Arène, pour qui peut l'ouvrir
          canOpen("/game-room") || canOpen("/arena") ? (
            <div className="flex flex-wrap gap-2">
              {canOpen("/game-room") && (
                <ButtonLink
                  to="/game-room"
                  variant="secondary"
                  size="sm"
                  icon={<Gamepad2 size={16} aria-hidden="true" />}
                >
                  Salle des jeux
                </ButtonLink>
              )}
              {canOpen("/arena") && (
                <ButtonLink
                  to="/arena"
                  variant="secondary"
                  size="sm"
                  icon={<Trophy size={16} aria-hidden="true" />}
                >
                  Arène
                </ButtonLink>
              )}
            </div>
          ) : undefined
        }
      />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_20rem] xl:[@media(max-height:800px)]:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="flex min-w-0 flex-col gap-6 xl:[@media(max-height:800px)]:gap-4">
          {/* La leçon à reprendre attend la progression : sans elle, la carte montrerait la
              première leçon, puis sauterait à la bonne */}
          {recommended !== null && !isProgressLoading && (
            // La leçon à reprendre : l'objet principal de l'Académie (EXT-243, partie C)
            <div className="min-w-0" data-primary>
              <NextStepCard
                recommended={recommended}
                progress={progressOf(recommended.course.level)}
              />
            </div>
          )}
          {courses !== null && <MyHomework />}
          {isContentPending && (
            <>
              <NextStepCardPlaceholder />
              <div aria-busy="true" className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {Array.from({ length: SKELETON_COURSES }, (_, index) => (
                  <Skeleton key={index} className="h-72 w-full" />
                ))}
              </div>
            </>
          )}
          {error !== null && (
            <ErrorState
              message={toProblem(error).detail}
              correlationId={toProblem(error).correlationId}
              onRetry={retry}
            />
          )}
          {courses !== null && courses.length === 0 && (
            <EmptyState
              title="Aucun parcours pour l'instant"
              description="Les parcours apparaissent ici dès qu'un formateur les publie."
            />
          )}
          {!isContentPending && courses !== null && courses.length > 0 && (
            <>
              <section aria-labelledby="mes-parcours" className="flex flex-col gap-4">
                <h2 id="mes-parcours" className="text-lg font-semibold text-text">
                  Mes parcours
                </h2>
                <div id={LESSONS_ANCHOR} className="scroll-mt-24">
                  <Tabs
                    label="Leçons par parcours"
                    value={selectedLevel}
                    onValueChange={selectLevel}
                    items={courses.map((course) => ({
                      value: course.level,
                      label: LEVEL_LABELS[course.level],
                      content: <CourseCard course={course} progress={progressOf(course.level)} />,
                    }))}
                  />
                </div>
                <FoldedPanel title="Comparer mes niveaux" mountsOnOpen>
                  <LevelOverview
                    courses={courses}
                    progressOf={progressOf}
                    selectedLevel={selectedLevel}
                    onShowLessons={(level) => {
                      selectLevel(level);
                      document
                        .getElementById(LESSONS_ANCHOR)
                        ?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                  />
                </FoldedPanel>
              </section>
              {sheets.length > 0 && (
                <FoldedPanel title="Fiches par classe" mountsOnOpen>
                  <AssetClassSheets
                    sheets={sheets}
                    stateOf={(slug) =>
                      lessonProgress === null
                        ? null
                        : lessonStateOf(lessonProgress.find((state) => state.lesson.slug === slug))
                    }
                  />
                </FoldedPanel>
              )}
            </>
          )}
          {!isContentPending && <HowToLearn />}
        </div>
        <AcademyAside />
      </div>
    </div>
  );
}

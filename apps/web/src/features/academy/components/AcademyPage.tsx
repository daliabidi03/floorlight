import { FlaskConical, Gamepad2, LineChart, Zap } from "lucide-react";

import { useCanOpen } from "@/features/auth/hooks/useCanOpen";
import { toProblem } from "@/shared/lib/api/problem";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useCourses } from "../hooks/useCourses";
import { useLearningProgress } from "../hooks/useLearningProgress";
import { AssetClassSheets } from "./AssetClassSheets";
import { AssistantCard } from "./AssistantCard";
import { CourseCard } from "./CourseCard";
import { HowToLearn } from "./HowToLearn";
import { NextStepCard } from "./NextStepCard";
import { NextStepCardPlaceholder } from "./NextStepCardPlaceholder";
import { recommendedStep } from "../utils/next-step";

const SKELETON_COURSES = 3;

/**
 * Académie (FOR-00, FOR-01, FOR-02, ADR-023) : les trois parcours de leçons courtes, chacune avec
 * un schéma à manipuler et un lien pour essayer dans le simulateur, et les fiches des classes
 * d'actifs en accès direct.
 */
export function AcademyPage() {
  // La Salle des jeux est pour qui joue (EXT-123) : le formateur et l'analyste n'y sont pas envoyés
  const canOpen = useCanOpen();
  const { courses, isLoading, error, retry } = useCourses();
  // La progression enrichit les parcours ; sans elle, ils restent lisibles
  const { progress } = useLearningProgress();
  // La prochaine étape suit la progression ; sans elle (chargement, erreur), le début du premier parcours
  const recommended = courses === null ? null : recommendedStep(courses, progress?.courses ?? null);
  const sheets = (courses ?? [])
    .flatMap((course) => course.lessons)
    .filter((lesson) => lesson.assetClass !== null);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Académie Floorlight"
        actions={
          <div className="flex flex-wrap gap-2">
            {canOpen("/game-room") && (
              <ButtonLink
                to="/game-room"
                variant="secondary"
                icon={<Gamepad2 size={16} aria-hidden="true" />}
              >
                Salle des jeux
              </ButtonLink>
            )}
            <ButtonLink
              to="/academy/scenarios"
              variant="secondary"
              icon={<Zap size={16} aria-hidden="true" />}
            >
              Scénarios de marché
            </ButtonLink>
            <ButtonLink
              to="/academy/advanced-strategies"
              variant="secondary"
              icon={<FlaskConical size={16} aria-hidden="true" />}
            >
              Stratégies avancées
            </ButtonLink>
            <ButtonLink
              to="/academy/progress"
              variant="secondary"
              icon={<LineChart size={16} aria-hidden="true" />}
            >
              Ma progression
            </ButtonLink>
          </div>
        }
      />
      {/* Statique, sous l'en-tête : rien au-dessus ne se charge après coup, rien ne la pousse */}
      <HowToLearn />
      {recommended !== null && <NextStepCard recommended={recommended} />}
      {recommended === null && isLoading && <NextStepCardPlaceholder />}
      <AssistantCard />
      {isLoading && (
        <div aria-busy="true" className="flex flex-col gap-4">
          <Skeleton className="h-36 w-full" />
          {Array.from({ length: SKELETON_COURSES }, (_, index) => (
            <Skeleton key={index} className="h-72 w-full" />
          ))}
        </div>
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
          image="salle-de-lecture"
        />
      )}
      {courses !== null && courses.length > 0 && (
        <>
          {sheets.length > 0 && <AssetClassSheets sheets={sheets} />}
          <div className="flex flex-col gap-6">
            {courses.map((course) => (
              <CourseCard
                key={course.level}
                course={course}
                progress={progress?.courses.find((item) => item.level === course.level) ?? null}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

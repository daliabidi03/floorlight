import { Link } from "react-router";

import { GlanceTile } from "@/features/profile/components/GlanceTile";
import { countOf, formatDate, formatNumber, formatRate } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import type {
  ClassroomOverviewResponse,
  CompetitionResponse,
  LessonEntryResponse,
} from "@/shared/lib/api/generated/core-api";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useInstructorDashboard } from "../hooks/useInstructorDashboard";
import { classAverage, weakestCourse } from "../utils/instructor-dashboard";

const STATUS_LABELS: Record<CompetitionResponse["status"], string> = {
  RUNNING: "En cours",
  UPCOMING: "À venir",
  FINISHED: "Terminé",
};
const SHOWN_COMPETITIONS = 4;
const UNAVAILABLE = "Indisponible pour le moment";

/** Une erreur de lecture, dite avec le message du serveur et « Réessayer ». */
function ReadingError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const problem = toProblem(error);
  return (
    <ErrorState message={problem.detail} correlationId={problem.correlationId} onRetry={onRetry} />
  );
}

/** La progression moyenne de chaque parcours, en barres qui partent de 0 (docs/02 §6). */
function CourseProgress({ overview }: { overview: ClassroomOverviewResponse }) {
  const weakest = weakestCourse(overview.courses);
  if (overview.courses.length === 0) {
    return (
      <EmptyState
        isCompact
        title="Aucun parcours commencé"
        description="La progression s'affiche dès la première leçon validée."
      />
    );
  }
  return (
    <>
      <ul className="flex flex-col gap-4">
        {overview.courses.map((course) => (
          <li key={course.level} className="flex flex-col gap-1.5">
            <span className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-medium text-text">{course.title}</span>
              <span className="text-text-muted">
                {course.averagePassedShare === null ? (
                  "Personne n'a commencé"
                ) : (
                  <>
                    <span className="font-numeric">{formatRate(course.averagePassedShare, 0)}</span>
                    {` · ${countOf(course.startedCount, "apprenant", "apprenants")}`}
                  </>
                )}
              </span>
            </span>
            <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-surface-2">
              <span
                className="block h-full rounded-full bg-accent"
                style={{ width: `${String(Math.round((course.averagePassedShare ?? 0) * 100))}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
      {weakest !== null && (
        <TakeawayLine>
          {`La classe valide le moins le parcours ${weakest.title} : ${formatRate(weakest.averagePassedShare ?? 0, 0)} de ses leçons en moyenne.`}
        </TakeawayLine>
      )}
    </>
  );
}

function StrugglingList({ overview }: { overview: ClassroomOverviewResponse }) {
  if (overview.struggling.length === 0) {
    return (
      <EmptyState
        isCompact
        title="Personne n'est en difficulté"
        description={`Aucun apprenant n'a raté ${String(overview.strugglingFailedQuizzes)} quiz ou plus sans les réussir ensuite.`}
      />
    );
  }
  return (
    <ul className="flex flex-col divide-y divide-border">
      {overview.struggling.map((learner) => (
        <li
          key={learner.userId}
          className="flex flex-wrap items-baseline justify-between gap-2 py-3"
        >
          <Link
            to={`/academy/learners/${learner.userId}`}
            className="font-medium text-text underline-offset-2 hover:underline"
          >
            {learner.displayName}
          </Link>
          <span className="text-sm text-text-muted">
            {countOf(learner.failedQuizCount, "quiz raté", "quiz ratés")}
            {learner.lastActivityAt !== null && ` · actif le ${formatDate(learner.lastActivityAt)}`}
          </span>
        </li>
      ))}
    </ul>
  );
}

function CompetitionList({ competitions }: { competitions: CompetitionResponse[] }) {
  if (competitions.length === 0) {
    return (
      <EmptyState
        isCompact
        title="Aucun concours en cours ni à venir"
        description="Créez un concours : vos apprenants s'y inscrivent depuis l'Arène."
        action={
          <ButtonLink to="/arena?nouveau=concours" variant="secondary">
            Créer un concours
          </ButtonLink>
        }
      />
    );
  }
  return (
    <ul className="flex flex-col divide-y divide-border">
      {competitions.slice(0, SHOWN_COMPETITIONS).map((competition) => (
        <li
          key={competition.id}
          className="flex flex-wrap items-baseline justify-between gap-2 py-3"
        >
          <Link
            to={`/arena/competitions/${competition.id}`}
            className="font-medium text-text underline-offset-2 hover:underline"
          >
            {competition.title}
          </Link>
          <span className="text-sm text-text-muted">
            {`${STATUS_LABELS[competition.status]} · du ${formatDate(competition.startsAt)} au ${formatDate(competition.endsAt)} · ${countOf(competition.participantCount, "inscrit", "inscrits")}`}
          </span>
        </li>
      ))}
    </ul>
  );
}

function LessonList({ lessons }: { lessons: LessonEntryResponse[] }) {
  if (lessons.length === 0) {
    return (
      <EmptyState
        isCompact
        title="Aucune leçon publiée"
        description="Écrivez une leçon : elle rejoint l'Académie dès sa publication."
      />
    );
  }
  return (
    <ul className="flex flex-col divide-y divide-border">
      {lessons.map((lesson) => (
        <li key={lesson.slug} className="flex flex-wrap items-baseline justify-between gap-2 py-3">
          <Link
            to={`/admin/learning-content/lessons/${lesson.slug}`}
            className="font-medium text-text underline-offset-2 hover:underline"
          >
            {lesson.title}
          </Link>
          <span className="text-sm text-text-muted">{`Modifiée le ${formatDate(lesson.updatedAt)}`}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Le tableau de bord du formateur (EXT-126) : « Comment va ma classe ? ». Trois chiffres, puis la
 * progression de chaque parcours, les apprenants à aider, les concours et les derniers contenus.
 * Des pseudonymes seulement, jamais d'adresse.
 */
export function InstructorDashboard() {
  const dashboard = useInstructorDashboard();
  const { overview, competitions, lessons } = dashboard;
  const running = competitions?.filter((competition) => competition.status === "RUNNING").length;
  const upcoming = competitions?.filter((competition) => competition.status === "UPCOMING").length;
  const average = overview === null ? null : classAverage(overview.courses);
  return (
    <div className="flex flex-col gap-6">
      <section
        aria-label="La classe en quatre chiffres"
        className="grid grid-cols-2 gap-4 xl:grid-cols-4"
      >
        <GlanceTile
          module="/academy/learners"
          label="Apprenants actifs"
          to="/academy/learners?filtre=actifs"
          value={
            overview === null
              ? dashboard.overviewError === null
                ? null
                : "—"
              : `${formatNumber(overview.activeLearnerCount, 0)} / ${formatNumber(overview.learnerCount, 0)}`
          }
          detail={
            overview === null
              ? dashboard.overviewError === null
                ? ""
                : UNAVAILABLE
              : `Actifs ces ${String(overview.activeWindowDays)} derniers jours`
          }
        />
        <GlanceTile
          module="/academy"
          label="Progression moyenne"
          to="/academy/learners"
          value={
            overview === null
              ? dashboard.overviewError === null
                ? null
                : "—"
              : average === null
                ? "—"
                : formatRate(average, 0)
          }
          detail="Leçons validées en moyenne"
        />
        <GlanceTile
          module="/academy/learners"
          label="En difficulté"
          to="/academy/learners?filtre=difficulte"
          value={
            overview === null
              ? dashboard.overviewError === null
                ? null
                : "—"
              : formatNumber(overview.struggling.length, 0)
          }
          detail={
            overview === null
              ? dashboard.overviewError === null
                ? ""
                : UNAVAILABLE
              : `Au moins ${String(overview.strugglingFailedQuizzes)} quiz ratés`
          }
        />
        <GlanceTile
          module="/arena"
          label="Sessions à venir"
          to="/arena"
          value={
            competitions === null
              ? dashboard.competitionsError === null
                ? null
                : "—"
              : formatNumber(upcoming ?? 0, 0)
          }
          detail={
            competitions === null
              ? dashboard.competitionsError === null
                ? ""
                : UNAVAILABLE
              : `Concours de l'Arène · ${formatNumber(running ?? 0, 0)} en cours`
          }
        />
      </section>
      <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-2">
        <Card
          title="Progression par parcours"
          description="Part moyenne des leçons validées, parmi ceux qui ont commencé le parcours."
        >
          {overview !== null && <CourseProgress overview={overview} />}
          {overview === null && dashboard.overviewError !== null && (
            <ReadingError error={dashboard.overviewError} onRetry={dashboard.retryOverview} />
          )}
          {overview === null && dashboard.overviewError === null && (
            <Skeleton className="h-40 w-full" />
          )}
        </Card>
        <Card title="Qui a besoin d'aide ?">
          {overview !== null && <StrugglingList overview={overview} />}
          {overview === null && dashboard.overviewError !== null && (
            <ReadingError error={dashboard.overviewError} onRetry={dashboard.retryOverview} />
          )}
          {overview === null && dashboard.overviewError === null && (
            <Skeleton className="h-40 w-full" />
          )}
        </Card>
        <Card title="Quels concours sont ouverts ?">
          {competitions !== null && <CompetitionList competitions={competitions} />}
          {competitions === null && dashboard.competitionsError !== null && (
            <ReadingError
              error={dashboard.competitionsError}
              onRetry={dashboard.retryCompetitions}
            />
          )}
          {competitions === null && dashboard.competitionsError === null && (
            <Skeleton className="h-32 w-full" />
          )}
        </Card>
        <Card title="Qu'ai-je publié dernièrement ?">
          {lessons !== null && <LessonList lessons={lessons} />}
          {lessons === null && dashboard.lessonsError !== null && (
            <ReadingError error={dashboard.lessonsError} onRetry={dashboard.retryLessons} />
          )}
          {lessons === null && dashboard.lessonsError === null && (
            <Skeleton className="h-32 w-full" />
          )}
        </Card>
      </div>
    </div>
  );
}

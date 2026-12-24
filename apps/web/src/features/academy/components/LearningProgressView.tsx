import { BookOpen, CheckCircle2, ClipboardCheck, Dumbbell } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { formatDateTime } from "@/shared/i18n/format";
import type {
  ActivityResponse,
  LearningProgressResponse,
} from "@/shared/lib/api/generated/core-api";
import { lessonPath } from "@/shared/lib/academy-links";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";

import { exercisesText } from "../utils/academy-text";
import { CourseProgressBar } from "./CourseProgressBar";

function activityText(entry: ActivityResponse): string {
  const score = `${String(entry.score ?? 0)} sur ${String(entry.questionCount ?? 0)}`;
  const outcome = entry.isPassed === true ? "réussi" : "à retenter";
  switch (entry.kind) {
    case "LESSON_READ":
      return `Leçon lue : ${entry.lesson?.title ?? ""}`;
    case "LESSON_QUIZ":
      return `Quiz « ${entry.lesson?.title ?? ""} » : ${score}, ${outcome}`;
    case "EXERCISE":
      return `Exercice réussi : ${entry.exerciseTitle ?? ""} (${entry.lesson?.title ?? ""})`;
    case "EVALUATION":
      return `Évaluation finale ${entry.courseTitle ?? ""} : ${score}, ${outcome}`;
  }
}

const ACTIVITY_ICONS = {
  LESSON_READ: BookOpen,
  LESSON_QUIZ: CheckCircle2,
  EXERCISE: Dumbbell,
  EVALUATION: ClipboardCheck,
};

/** Les titres et les états vides, selon que l'élève regarde sa progression ou un formateur la sienne. */
const WORDING = {
  own: {
    scores: "Mes scores aux quiz",
    noScore:
      "Chaque leçon se termine par un quiz d'au moins 5 questions : votre meilleur score s'affichera ici.",
    noSkill: "Les compétences d'une leçon s'ajoutent ici quand vous réussissez son quiz.",
    activity: "Mon activité",
    activityList: "Mes dernières actions",
    noActivity:
      "Ouvrez une leçon de l'Académie : vos lectures, quiz et évaluations s'afficheront ici.",
  },
  learner: {
    scores: "Scores aux quiz",
    noScore: "Cet élève n'a encore passé aucun quiz.",
    noSkill: "Cet élève n'a encore réussi aucun quiz : aucune compétence acquise.",
    activity: "Activité",
    activityList: "Dernières actions de l'élève",
    noActivity: "Cet élève n'a encore rien fait dans l'Académie.",
  },
};

/** Les dernières actions montrées d'emblée ; les autres sont à un clic. */
const SHOWN_ACTIVITY = 6;

/**
 * La progression d'un élève (FOR-07) : par parcours (leçons validées, exercices réussis,
 * évaluation finale), scores aux quiz, compétences acquises et activité. La même vue pour
 * l'élève (« Ma progression ») et pour le formateur qui le suit (ADR-027 D5).
 */
export function LearningProgressView({
  progress,
  isOwn,
}: {
  progress: LearningProgressResponse;
  isOwn: boolean;
}) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const [isActivityOpen, setIsActivityOpen] = useState(false);
  const shownActivity = isActivityOpen
    ? progress.activity
    : progress.activity.slice(0, SHOWN_ACTIVITY);
  const hiddenCount = progress.activity.length - shownActivity.length;
  const wording = isOwn ? WORDING.own : WORDING.learner;
  const scored = progress.courses.flatMap((course) =>
    course.lessons.filter((state) => state.bestScore !== null).map((state) => ({ course, state })),
  );
  return (
    <>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {progress.courses.map((course) => (
          <Card key={course.level} title={course.title} headingLevel={2}>
            <div className="flex flex-col gap-2">
              <CourseProgressBar
                passed={course.passedCount}
                total={course.lessonCount}
                label={`Progression du parcours ${course.title}`}
              />
              <p className="text-sm text-text-muted">
                {course.exerciseCount > 0 &&
                  `${exercisesText(course.exercisesPassed, course.exerciseCount)} · `}
                {course.readCount} {course.readCount > 1 ? "leçons lues" : "leçon lue"} ·{" "}
                {course.evaluation === null
                  ? "évaluation finale pas encore passée"
                  : `évaluation finale : ${String(course.evaluation.bestScore)} sur ${String(course.evaluation.questionCount)}${course.evaluation.isPassed ? ", validée" : ""}`}
              </p>
            </div>
          </Card>
        ))}
      </div>
      <Card title={wording.scores}>
        {scored.length === 0 ? (
          <EmptyState title="Aucun quiz pour l'instant" description={wording.noScore} />
        ) : (
          <table className="w-full text-sm">
            <caption className="sr-only">Meilleur score à chaque quiz passé</caption>
            <thead>
              <tr className="text-left text-text-muted">
                <th scope="col" className="py-2 font-medium">
                  Leçon
                </th>
                <th scope="col" className="py-2 font-medium">
                  Parcours
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Meilleur score
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  État
                </th>
              </tr>
            </thead>
            <tbody>
              {scored.map(({ course, state }) => (
                <tr key={state.lesson.slug} className="border-t border-border">
                  <td className="py-2">
                    <Link
                      to={lessonPath(state.lesson.slug)}
                      className="text-text underline-offset-2 hover:underline"
                    >
                      {state.lesson.title}
                    </Link>
                  </td>
                  <td className="py-2 text-text-muted">{course.title}</td>
                  <td className="py-2 text-right font-numeric">
                    {state.bestScore} sur {state.questionCount}
                  </td>
                  <td
                    className={`py-2 text-right ${state.isPassed ? "text-gain-text" : "text-text-muted"}`}
                  >
                    {state.isPassed ? "Validée" : "À retenter"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Compétences acquises">
          {progress.skills.length === 0 ? (
            <EmptyState title="Pas encore de compétence" description={wording.noSkill} />
          ) : (
            <ul className="flex flex-col gap-2">
              {progress.skills.map((skill) => (
                <li key={`${skill.lesson.slug}-${skill.skill}`} className="flex items-start gap-2">
                  <CheckCircle2
                    size={18}
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-gain-text"
                  />
                  <span className="flex flex-col">
                    <span className="text-text">{skill.skill}</span>
                    <span className="text-xs text-text-muted">
                      {skill.lesson.title} · {formatDateTime(skill.acquiredAt, timezone)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title={wording.activity}>
          {progress.activity.length === 0 ? (
            <EmptyState
              title="Rien pour l'instant"
              description={wording.noActivity}
              {...(isOwn
                ? {
                    action: (
                      <Link to="/academy" className="font-medium text-accent-text underline">
                        Voir les parcours
                      </Link>
                    ),
                  }
                : {})}
            />
          ) : (
            <ol aria-label={wording.activityList} className="flex flex-col gap-2">
              {shownActivity.map((entry, index) => {
                const Icon = ACTIVITY_ICONS[entry.kind];
                return (
                  <li
                    key={`${entry.kind}-${entry.at}-${String(index)}`}
                    className="flex items-start gap-2 text-sm"
                  >
                    <Icon
                      size={16}
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 text-text-muted"
                    />
                    <span className="flex flex-col">
                      <span className="text-text">{activityText(entry)}</span>
                      <span className="text-xs text-text-muted">
                        {formatDateTime(entry.at, timezone)}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
          {hiddenCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="mt-3"
              onClick={() => {
                setIsActivityOpen(true);
              }}
            >
              Voir {String(hiddenCount)} de plus
            </Button>
          )}
        </Card>
      </div>
    </>
  );
}

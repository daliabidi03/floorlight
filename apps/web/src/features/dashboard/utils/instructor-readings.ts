import { countOf, formatNumber, formatRate } from "@/shared/i18n/format";
import type {
  ClassroomOverviewResponse,
  CompetitionResponse,
} from "@/shared/lib/api/generated/core-api";

import type { StatusReading } from "./role-overview";
import { weakestCourse } from "./instructor-dashboard";

const LEARNERS = { label: "Suivre les apprenants", to: "/academy/learners" };

/** La bande du formateur : qui accompagner, quoi reprendre, qui est actif, quel concours suivre. */
export function instructorReadings(
  overview: ClassroomOverviewResponse | null,
  competitions: CompetitionResponse[] | null,
): StatusReading[] {
  const struggling = overview?.struggling ?? [];
  const course = overview === null ? null : weakestCourse(overview.courses);
  const running = competitions?.filter((item) => item.status === "RUNNING") ?? [];
  return [
    {
      key: "struggling",
      label: "À accompagner",
      value: overview === null ? null : formatNumber(struggling.length, 0),
      detail:
        overview === null
          ? ""
          : struggling.length === 0
            ? "Personne n'est en difficulté."
            : struggling.map((learner) => learner.displayName).join(", "),
      tone: struggling.length > 0 ? "warning" : "neutral",
      action: { ...LEARNERS, to: "/academy/learners?filtre=difficulte" },
    },
    {
      key: "course",
      label: "Parcours à reprendre",
      value: overview === null ? null : (course?.title ?? "—"),
      detail:
        course === null
          ? "Aucun parcours commencé."
          : `${formatRate(course.averagePassedShare ?? 0, 0)} des leçons validées en moyenne`,
      tone: "neutral",
      action: { label: "Ouvrir l'Académie", to: "/academy" },
    },
    {
      key: "active",
      label: "Apprenants actifs",
      value:
        overview === null
          ? null
          : `${formatNumber(overview.activeLearnerCount, 0)}/${formatNumber(overview.learnerCount, 0)}`,
      detail: overview === null ? "" : `Ces ${String(overview.activeWindowDays)} derniers jours`,
      tone: "neutral",
      action: { ...LEARNERS, to: "/academy/learners?filtre=actifs" },
    },
    {
      key: "competitions",
      label: "Concours en cours",
      value: competitions === null ? null : formatNumber(running.length, 0),
      detail:
        running[0] === undefined
          ? "Aucun concours ouvert."
          : `${running[0].title} · ${countOf(running[0].participantCount, "inscrit", "inscrits")}`,
      tone: "neutral",
      action: { label: "Ouvrir l'Arène", to: "/arena" },
    },
  ];
}

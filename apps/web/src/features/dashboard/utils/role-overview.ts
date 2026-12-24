import { ratioText } from "@/features/stress-testing/utils/verdict";
import { countOf, formatNumber, formatRate } from "@/shared/i18n/format";
import type {
  ClassroomOverviewResponse,
  CompetitionResponse,
  StatisticsResponse,
  SupervisionResponse,
} from "@/shared/lib/api/generated/core-api";
import type { AdminDataSourceResponse } from "@/shared/lib/api/generated/market-engine";
import type {
  StressRunResponse,
  StressRunSummaryResponse,
} from "@/shared/lib/api/generated/risk-lab";

import {
  adminReadings,
  type ReadingTone,
  type SourceProblem,
  sourceProblems,
} from "./admin-readings";
import { analystReadings, type StressReading } from "./analyst-dashboard";
import { classAverage } from "./instructor-dashboard";
import { instructorReadings } from "./instructor-readings";
import type { NextStepLine } from "./next-step-text";

/** Un chiffre du tableau de bord : ce qu'il veut dire, et l'écran où agir. */
export interface StatusReading {
  key: string;
  label: string;
  /** `null` pendant la lecture. */
  value: string | null;
  detail: string;
  tone: ReadingTone;
  action: { label: string; to: string };
}

/** Ce que montre la carte vedette d'un rôle, et ses trois étapes (ADR-117). */
export interface RoleOverview {
  title: string;
  link: { label: string; to: string };
  main: Pick<StatusReading, "label" | "value" | "detail" | "tone">;
  gauge: { label: string; value: string; share: number } | null;
  cells: StatusReading[];
  steps: NextStepLine[];
}

const NOT_KNOWN = "—";

function pick(readings: StatusReading[], keys: string[]): StatusReading[] {
  return keys.flatMap((key) => readings.find((reading) => reading.key === key) ?? []);
}

function sourcesStep(problems: SourceProblem[]): NextStepLine {
  const to = "/admin/market-data";
  if (problems.length === 0) {
    return { title: "Suivre les sources", context: "Données de marché", to };
  }
  return {
    title: `Revoir ${countOf(problems.length, "source", "sources")}`,
    context: "Données de marché",
    to,
  };
}

export function adminOverview({
  supervision,
  sources,
  statistics,
  isSupervisionLoading,
  areSourcesRead,
}: {
  supervision: SupervisionResponse | null;
  sources: AdminDataSourceResponse[] | null;
  statistics: StatisticsResponse | null;
  isSupervisionLoading: boolean;
  areSourcesRead: boolean;
}): RoleOverview {
  const problems = areSourcesRead ? sourceProblems(supervision, sources) : [];
  const readings: StatusReading[] = adminReadings(supervision, statistics, problems);
  const services = supervision?.metrics.services ?? [];
  const up = services.filter((service) => service.isUp).length;
  const down = services.length - up;
  const isKnown = services.length > 0;
  return {
    title: "La plateforme",
    link: { label: "Voir la supervision", to: "/admin/supervision" },
    main: {
      label: "État des services",
      value: isKnown
        ? down === 0
          ? "Tout fonctionne"
          : countOf(down, "service en panne", "services en panne")
        : isSupervisionLoading
          ? null
          : NOT_KNOWN,
      detail: isKnown
        ? down === 0
          ? ""
          : (readings[0]?.detail ?? "")
        : isSupervisionLoading
          ? ""
          : "Mesures indisponibles.",
      tone: !isKnown ? "neutral" : down === 0 ? "good" : "bad",
    },
    gauge: isKnown
      ? {
          label: "Services qui répondent",
          value: `${String(up)}/${String(services.length)}`,
          share: up / services.length,
        }
      : null,
    cells: pick(readings, ["sources", "clients", "orders", "errors"]).map((reading) => {
      // Un zéro ne s'annonce qu'une fois les sources lues
      if (reading.key !== "sources" || (areSourcesRead && sources !== null)) {
        return reading;
      }
      return {
        ...reading,
        value: areSourcesRead ? NOT_KNOWN : null,
        detail: areSourcesRead ? "Lecture impossible." : "",
        tone: "neutral",
      };
    }),
    steps: [
      sourcesStep(problems),
      {
        title: "Gérer les utilisateurs",
        context: "Comptes, rôles et invitations",
        to: "/admin/users",
      },
      {
        title: "Voir un autre rôle",
        context: "Aperçu en lecture seule",
        to: "/admin/role-preview",
      },
    ],
  };
}

export function analystOverview(
  runs: StressRunSummaryResponse[] | null,
  stress: { run: StressRunResponse; reading: StressReading } | null | undefined,
  now: Date,
): RoleOverview {
  const readings = analystReadings(runs, stress, now);
  const latest = readings[0];
  const reading = stress?.reading ?? null;
  const lowest = (reading?.banks ?? [])
    .map((bank) => bank.worstSolvency)
    .filter((value): value is number => value !== null)
    .reduce<number | null>((low, value) => (low === null ? value : Math.min(low, value)), null);
  const threshold = reading?.solvencyThreshold ?? null;
  return {
    title: "Votre dernier stress test",
    link: latest?.action ?? { label: "Ouvrir le stress testing", to: "/stress-testing" },
    main: {
      label: "Résultat",
      value: stress === null ? "Aucun test lancé" : (latest?.value ?? null),
      detail:
        stress === undefined
          ? ""
          : stress === null
            ? "Choisissez un scénario pour voir quelles banques résistent."
            : (latest?.detail ?? ""),
      tone: latest?.tone ?? "neutral",
    },
    gauge:
      lowest === null || threshold === null || threshold <= 0
        ? null
        : {
            label: "Solvabilité la plus basse",
            value: `${ratioText(lowest)} pour ${ratioText(threshold)} exigés`,
            share: lowest / threshold,
          },
    cells: pick(readings, ["below", "recent"]),
    steps: [
      {
        title: "Lancer un stress test",
        context: "Les banques tunisiennes face à un choc",
        to: "/stress-testing",
      },
      {
        title: "Voir les scénarios et seuils",
        context: "Les règles appliquées à chaque test",
        to: "/stress-testing/scenarios-and-thresholds",
      },
      {
        title: "Ouvrir l'actuariat",
        context: "Tarification, marges et provisions",
        to: "/actuarial",
      },
    ],
  };
}

export function instructorOverview(
  overview: ClassroomOverviewResponse | null,
  competitions: CompetitionResponse[] | null,
  hasCompetitionsFailed = false,
): RoleOverview {
  const readings = instructorReadings(overview, competitions);
  const average = overview === null ? null : classAverage(overview.courses);
  const struggling = overview?.struggling ?? [];
  const isEmpty = overview?.learnerCount === 0;
  return {
    title: "Votre classe",
    link: { label: "Voir les apprenants", to: "/academy/learners" },
    main: {
      label: "Apprenants actifs",
      value:
        overview === null
          ? null
          : isEmpty
            ? "0"
            : `${formatNumber(overview.activeLearnerCount, 0)} sur ${formatNumber(overview.learnerCount, 0)}`,
      detail:
        overview === null
          ? ""
          : isEmpty
            ? "Aucun apprenant pour l'instant."
            : `Ces ${String(overview.activeWindowDays)} derniers jours`,
      tone: "neutral",
    },
    gauge:
      average === null
        ? null
        : { label: "Leçons validées en moyenne", value: formatRate(average, 0), share: average },
    cells: pick(readings, ["struggling", "course", "competitions"]).map((reading) =>
      reading.key === "competitions" && competitions === null
        ? {
            ...reading,
            value: hasCompetitionsFailed ? NOT_KNOWN : null,
            detail: hasCompetitionsFailed ? "Lecture impossible." : "",
          }
        : reading,
    ),
    steps: [
      struggling.length === 0
        ? {
            title: "Suivre les apprenants",
            context: "Leçons et quiz de chacun",
            to: "/academy/learners",
          }
        : {
            title: `Accompagner ${countOf(struggling.length, "apprenant", "apprenants")}`,
            context: struggling.map((learner) => learner.displayName).join(", "),
            to: "/academy/learners",
          },
      {
        title: "Créer un concours",
        context: "Vos apprenants s'y inscrivent depuis l'Arène",
        to: "/arena?nouveau=concours",
      },
      {
        title: "Écrire une leçon",
        context: "Elle rejoint l'Académie dès sa publication",
        to: "/admin/learning-content/new-lesson",
      },
    ],
  };
}

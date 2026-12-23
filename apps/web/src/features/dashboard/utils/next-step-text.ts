import { type CourseLevelCode, evaluationPath } from "@/features/academy/utils/academy-text";
import type { NextStepResponse } from "@/shared/lib/api/generated/core-api";
import { countOf, formatDate } from "@/shared/i18n/format";

/**
 * « Votre prochaine étape » (EXT-243, B.5, F-DSH-03) : chaque étape a un titre, une ligne de
 * contexte tirée de vraies données et son écran. Jamais une recommandation d'achat ou de vente.
 * L'ordre vient du serveur ; l'écran garde les cinq premières que le rôle peut ouvrir.
 */

export const SHOWN_STEPS = 5;

export interface NextStepLine {
  title: string;
  context: string;
  to: string;
}

/** Les noms des indices proposés sans position (la fiche d'un indice). */
const INDEX_NAMES: Record<string, string> = { SPX: "S&P 500" };

const COURSE_LEVELS: readonly string[] = ["BEGINNER", "INTERMEDIATE", "ADVANCED"];

function isCourseLevel(level: string): level is CourseLevelCode {
  return COURSE_LEVELS.includes(level);
}

export function nextStepLineOf(step: NextStepResponse): NextStepLine | null {
  if (step.lesson !== null) {
    const lesson = step.lesson;
    if (lesson.lessonSlug === null || lesson.lessonTitle === null) {
      return isCourseLevel(lesson.courseLevel)
        ? {
            title: "Passer l'évaluation",
            context: `${lesson.courseTitle} : ${String(lesson.passedCount)} leçons validées sur ${String(lesson.lessonCount)}`,
            to: evaluationPath(lesson.courseLevel),
          }
        : null;
    }
    return {
      title: "Reprendre la leçon",
      context: `${lesson.lessonTitle} · leçon ${String(lesson.position)} sur ${String(lesson.lessonCount)}`,
      to: `/academy/lessons/${encodeURIComponent(lesson.lessonSlug)}`,
    };
  }
  if (step.competition !== null) {
    const competition = step.competition;
    return {
      title: "Suivre le concours",
      context:
        competition.rank === null
          ? `${competition.title} · ${countOf(competition.participantCount, "inscrit", "inscrits")}`
          : `Rang ${String(competition.rank)} sur ${String(competition.participantCount)} · jusqu'au ${formatDate(competition.endsAt)}`,
      to: `/arena/competitions/${competition.competitionId}`,
    };
  }
  if (step.instrument !== null) {
    const symbol = step.instrument.symbol;
    return {
      title: "Analyser un instrument",
      context: step.instrument.isLargestPosition
        ? `La fiche ${symbol}, votre plus grande position`
        : `La fiche du ${INDEX_NAMES[symbol] ?? symbol}`,
      to: `/markets/${encodeURIComponent(symbol)}`,
    };
  }
  if (step.strategies !== null) {
    return {
      title: "Comparer des stratégies",
      context:
        step.strategies.lastBacktestName === null
          ? "Quatre classiques face à l'achat-conservation"
          : `Dernier backtest : ${step.strategies.lastBacktestName}`,
      to: "/strategies",
    };
  }
  if (step.stressTest !== null) {
    const stress = step.stressTest;
    return {
      title: stress.isPublished ? "Lire un stress test publié" : "Lancer un stress test",
      context:
        stress.lastTitle === null
          ? "Les banques tunisiennes face à un choc"
          : `Dernier : ${stress.lastTitle}`,
      to: stress.isPublished ? "/stress-testing/published" : "/stress-testing",
    };
  }
  if (step.allocation !== null) {
    const { positionCount, assetClassCount } = step.allocation;
    return {
      title: "Explorer la répartition",
      context:
        positionCount === 0
          ? "Aucune position pour l'instant"
          : `${countOf(positionCount, "position", "positions")}, ${countOf(assetClassCount, "classe d'actifs", "classes d'actifs")}`,
      to: "/portfolios",
    };
  }
  if (step.aiAnalysis !== null) {
    const ai = step.aiAnalysis;
    const day = ai.at === null ? "" : ` du ${formatDate(ai.at)}`;
    return {
      title: "Relire une analyse IA",
      context:
        ai.kind === "PREDICTION" && ai.symbol !== null
          ? `Prédiction ${ai.symbol}${day}, avec son intervalle`
          : ai.kind === "AGENT" && ai.symbol !== null
            ? `Agent sur ${ai.symbol}${day}, face à l'achat-conservation`
            : "Prédiction, sentiment et agent, avec leurs limites",
      to: "/my-analyses",
    };
  }
  return null;
}

/** Les cinq premières étapes que le rôle peut ouvrir, dans l'ordre du serveur. */
export function shownSteps(
  steps: NextStepResponse[],
  canOpenPath: (path: string) => boolean,
): NextStepLine[] {
  return steps
    .map(nextStepLineOf)
    .filter((line): line is NextStepLine => line !== null && canOpenPath(line.to))
    .slice(0, SHOWN_STEPS);
}

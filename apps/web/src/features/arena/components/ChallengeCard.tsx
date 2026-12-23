import { CircleCheck } from "lucide-react";

import type { ChallengeResponse } from "@/shared/lib/api/generated/core-api";
import { BriefText } from "@/shared/ui/BriefText";

import { earnedText, progressText } from "../utils/challenge-text";
import { BadgeIcon } from "./BadgeIcon";

/**
 * Un défi et son badge (ADR-026 D6) : ce qu'il faut faire, où j'en suis, et quand il a été réussi.
 * Un badge pas encore gagné se lit à son icône éteinte et à sa progression (« 0 sur 1 ») : aucun
 * « à gagner » en plus (EXT-113).
 */
export function ChallengeCard({ challenge }: { challenge: ChallengeResponse }) {
  return (
    <li className="flex flex-col gap-3 rounded-card surface-glass border p-5">
      <div className="flex items-center gap-3">
        <BadgeIcon icon={challenge.badge.icon} isEarned={challenge.isCompleted} />
        <div className="min-w-0">
          <h3 className="text-base text-text">{challenge.title}</h3>
          <p className="text-sm text-text-muted">
            <span className="sr-only">Badge </span>« {challenge.badge.name} »
          </p>
        </div>
      </div>
      {/* Un défi réussi ne redit pas sa consigne : ce qui reste à faire passe devant (EXT-244) */}
      {!challenge.isCompleted && (
        <BriefText title={challenge.title} text={challenge.description} className="text-sm" />
      )}
      <div className="mt-auto flex flex-col gap-1">
        <div
          role="progressbar"
          aria-label={`Progression : ${challenge.title}`}
          aria-valuemin={0}
          aria-valuemax={challenge.target}
          aria-valuenow={challenge.progress}
          aria-valuetext={progressText(challenge)}
          className="h-2 overflow-hidden rounded-full bg-surface-2"
        >
          <div
            className="h-full rounded-full bg-gain"
            style={{ width: `${String((challenge.progress / challenge.target) * 100)}%` }}
          />
        </div>
        <p className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-numeric text-text-muted">{progressText(challenge)}</span>
          <span
            className={
              challenge.isCompleted
                ? "inline-flex items-center gap-1 text-gain-text"
                : "text-text-muted"
            }
          >
            {challenge.isCompleted && <CircleCheck size={16} aria-hidden="true" />}
            {earnedText(challenge)}
          </span>
        </p>
      </div>
    </li>
  );
}

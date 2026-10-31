import { m, useReducedMotion } from "motion/react";

import { formatRate } from "@/shared/i18n/format";

import { Button } from "./Button";
import { DURATION, EASE, REDUCED_FADE } from "./motion/motion-tokens";
import { Notice } from "./Notice";

export type JobState = "QUEUED" | "RUNNING" | "SUCCEEDED" | "FAILED" | "CANCELLED";

interface JobProgressProps {
  /** Ce qui est calculé (« Backtest de 4 stratégies »). */
  title: string;
  status: JobState;
  /** De 0 à 100. */
  progress: number;
  /** L'étape en cours, dite par le service (« Stratégie 2 sur 4 : RSI »). */
  message: string;
  error?: string | null;
  onCancel?: () => void;
  isCancelling?: boolean;
}

const PERCENT = 100;
const STATE_LABELS: Record<JobState, string> = {
  QUEUED: "En attente",
  RUNNING: "En cours",
  SUCCEEDED: "Terminé",
  FAILED: "Échoué",
  CANCELLED: "Annulé",
};

/**
 * Progression d'un calcul long (NFR-01, ADR-002 D8) : barre qui avance en douceur à chaque étape
 * reçue (docs/02 §8 bis ; un simple fondu avec moins d'animations), étape en cours, bouton
 * d'annulation. La barre est un `progressbar` dont la valeur et l'étape sont lues aux lecteurs
 * d'écran ; l'état est écrit en toutes lettres, jamais dit par la seule couleur.
 */
export function JobProgress({
  title,
  status,
  progress,
  message,
  error = null,
  onCancel,
  isCancelling = false,
}: JobProgressProps) {
  const isReduced = useReducedMotion() === true;
  const isActive = status === "QUEUED" || status === "RUNNING";
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-medium text-text">
          {title} · <span className="text-text-muted">{STATE_LABELS[status]}</span>
        </p>
        <p className="font-numeric text-sm text-text-muted">{formatRate(progress / PERCENT, 0)}</p>
      </div>
      <div
        role="progressbar"
        aria-label={title}
        aria-valuemin={0}
        aria-valuemax={PERCENT}
        aria-valuenow={progress}
        aria-valuetext={`${String(progress)} % : ${message}`}
        className="h-2 overflow-hidden rounded-full bg-surface-2"
      >
        <m.div
          className="h-full origin-left rounded-full bg-accent"
          initial={false}
          animate={{ scaleX: progress / PERCENT }}
          transition={{
            duration: isReduced ? REDUCED_FADE : DURATION.ample,
            ease: [...EASE.standard],
          }}
        />
      </div>
      <p aria-live="polite" className="text-sm text-text-muted">
        {message}
      </p>
      {status === "FAILED" && (
        <Notice tone="error" title="Le calcul n'a pas abouti">
          {error ?? "Réessayez dans un instant."}
        </Notice>
      )}
      {status === "CANCELLED" && <Notice tone="info" title="Calcul annulé" />}
      {isActive && onCancel !== undefined && (
        <div>
          <Button variant="secondary" onClick={onCancel} disabled={isCancelling}>
            {isCancelling ? "Annulation…" : "Annuler le calcul"}
          </Button>
        </div>
      )}
    </section>
  );
}

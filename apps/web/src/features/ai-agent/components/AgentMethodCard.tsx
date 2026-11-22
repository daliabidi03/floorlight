import type { AgentAlgorithm } from "@/shared/lib/api/generated/ai-service";
import { MoreDetails } from "@/shared/ui/MoreDetails";

import { AGENT_METHODS } from "../utils/agent-methods";

/**
 * La méthode choisie, expliquée : ce qu'elle apprend ; ses forces, ses limites et quand la choisir
 * dans un volet (EXT-233).
 */
export function AgentMethodCard({ algorithm }: { algorithm: AgentAlgorithm }) {
  const method = AGENT_METHODS[algorithm];
  return (
    <section
      data-audit-content=""
      aria-label={`La méthode ${algorithm} en bref`}
      aria-live="polite"
      className="@container rounded-card border border-border p-4 text-sm"
    >
      <dl className="grid gap-2 @md:grid-cols-[auto_1fr] @md:gap-x-4">
        <dt className="font-medium text-text">Ce qu'elle apprend</dt>
        <dd className="text-text-muted">{method.learns}</dd>
      </dl>
      {/* Forces, limites et quand la choisir dans un volet (EXT-233) : la colonne des réglages
          reste courte ; ce qu'elle apprend reste écrit */}
      <div className="mt-2">
        <MoreDetails label="Forces, limites, quand la choisir">
          <dl className="grid gap-2 @md:grid-cols-[auto_1fr] @md:gap-x-4">
            <dt className="font-medium text-gain-text">Ses forces</dt>
            <dd className="text-text-muted">{method.strengths}</dd>
            <dt className="font-medium text-loss-text">Ses limites</dt>
            <dd className="text-text-muted">{method.limits}</dd>
            <dt className="font-medium text-text">Quand la choisir</dt>
            <dd className="text-text-muted">{method.whenToChoose}</dd>
          </dl>
        </MoreDetails>
      </div>
    </section>
  );
}

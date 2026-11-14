import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { KeyFigures } from "@/shared/ui/KeyFigures";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useDaliUsage } from "../hooks/useDaliUsage";
import { count } from "../utils/statistics-text";

/**
 * Dali dans l'usage de la plateforme (EXT-116) : conversations, échanges et comptes qui s'en
 * servent, depuis le début. Des nombres seulement : aucun administrateur ne lit une conversation.
 */
export function DaliUsageCard() {
  const { usage, problem, retry } = useDaliUsage();
  return (
    <Card title="Dali" description="Des nombres seulement : aucune conversation n'est lisible ici.">
      {problem !== null ? (
        <ErrorState message={problem} onRetry={retry} />
      ) : usage === null ? (
        <Skeleton className="h-24 w-full" />
      ) : (
        <KeyFigures
          label="Usage de Dali"
          figures={[
            { label: "Conversations", value: count(usage.conversationCount), of: null },
            { label: "Échanges", value: count(usage.exchangeCount), of: null },
            { label: "Comptes", value: count(usage.userCount), of: null },
          ]}
        />
      )}
    </Card>
  );
}

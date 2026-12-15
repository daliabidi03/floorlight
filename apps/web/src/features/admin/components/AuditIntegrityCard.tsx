import { ShieldCheck } from "lucide-react";

import type {
  AuditVerificationResponse,
  verifyAuditLogResponse,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { formatDateTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import type { UseMutationResult } from "@tanstack/react-query";
import { Button } from "@/shared/ui/Button";
import { QuietCardsContext } from "@/shared/lib/surface";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { Notice } from "@/shared/ui/Notice";

type Verification = UseMutationResult<verifyAuditLogResponse, unknown, void>;

const HASH_PREVIEW_LENGTH = 16;

function ResultNotice({
  result,
  timezone,
}: {
  result: AuditVerificationResponse;
  timezone: string;
}) {
  const verifiedAt = formatDateTime(result.verifiedAt, timezone);
  if (result.isIntact) {
    return (
      <Notice tone="success" title="Journal intact">
        <p>{result.explanation}</p>
        <p className="mt-1 text-xs text-text-muted">
          Vérifié le {verifiedAt}. Dernière empreinte{" "}
          <InfoBubble code="audit-fingerprint" label="Empreinte" /> :{" "}
          <span className="font-numeric break-all">{result.lastHash}</span> — notez-la : la
          prochaine vérification doit la retrouver dans la chaîne.
        </p>
      </Notice>
    );
  }
  return (
    <Notice tone="error" title="Altération détectée">
      <p>{result.explanation}</p>
      <p className="mt-1 text-xs text-text-muted">
        Vérifié le {verifiedAt} ; {result.checkedCount} ligne(s) intacte(s) avant celle-ci. Dernière
        empreinte valide :{" "}
        <span className="font-numeric">{result.lastHash.slice(0, HASH_PREVIEW_LENGTH)}…</span>
      </p>
    </Notice>
  );
}

/**
 * Vérification d'intégrité (EXT-07) : toute la chaîne est recalculée par le serveur ; une ligne
 * modifiée, supprimée ou insérée est signalée avec son numéro.
 */
export function AuditIntegrityCard({
  verification,
  canVerify,
}: {
  verification: Verification;
  canVerify: boolean;
}) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const result = verification.data?.status === 200 ? verification.data.data : null;
  return (
    // Une ligne tant que rien n'est vérifié (EXT-243, jury) : la phrase de méthode derrière ⓘ
    <QuietCardsContext value={true}>
      <Card
        title="Le journal a-t-il été modifié ?"
        description="Chaque ligne est scellée par une empreinte HMAC-SHA256 qui dépend de la précédente : modifier, supprimer ou insérer une ligne casse la chaîne."
        actions={
          canVerify ? (
            <Button
              icon={<ShieldCheck size={16} aria-hidden="true" />}
              disabled={verification.isPending}
              onClick={() => {
                verification.mutate();
              }}
            >
              {verification.isPending ? "Vérification…" : "Vérifier l'intégrité"}
            </Button>
          ) : undefined
        }
      >
        {/* Vide tant que rien n'est vérifié : la carte se referme sur sa ligne (EXT-243, jury) */}
        <div aria-live="polite" className="-mt-4 [&:not(:empty)]:mt-0">
          {result !== null && <ResultNotice result={result} timezone={timezone} />}
          {verification.isError && <ErrorState message={toProblem(verification.error).detail} />}
          {result === null && !verification.isError && !canVerify && (
            <p className="text-sm text-text-muted">
              La vérification est réservée aux administrateurs autorisés à vérifier le journal.
            </p>
          )}
        </div>
      </Card>
    </QuietCardsContext>
  );
}

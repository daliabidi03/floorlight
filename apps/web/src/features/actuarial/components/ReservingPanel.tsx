import { useState } from "react";

import { useFollowedRiskJob } from "@/features/stress-testing/hooks/useFollowedRiskJob";
import { normalizeDecimalInput } from "@/shared/i18n/decimal-input";
import { formatDateTime } from "@/shared/i18n/format";
import type { TriangleCode } from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { JobProgress } from "@/shared/ui/JobProgress";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TextField } from "@/shared/ui/TextField";

import { useReservingStudies, useStartReserving, useTriangles } from "../hooks/useStudies";
import { ReservingResult } from "./ReservingResult";

/** Provisionner (ACT-04) : choisir un triangle, comparer les méthodes, rouvrir une étude. */
export function ReservingPanel({ studyId }: { studyId: string | null }) {
  const { triangles, problem, retry } = useTriangles();
  const { studies } = useReservingStudies();
  const starting = useStartReserving();
  const { job, cancel, isCancelling } = useFollowedRiskJob(starting.jobId, starting.refresh);
  const [code, setCode] = useState<TriangleCode>("RAA");
  const [aPriori, setAPriori] = useState("");
  const [chosenId, setChosenId] = useState(studyId);
  const isRunning = job !== null && (job.status === "QUEUED" || job.status === "RUNNING");
  const chosen = studies?.find((item) => item.id === chosenId) ?? studies?.[0] ?? null;
  const parsed = Number(normalizeDecimalInput(aPriori));
  const isAPrioriValid = aPriori.trim() === "" || (Number.isFinite(parsed) && parsed > 0);
  if (problem !== null) {
    return (
      <ErrorState message={problem.detail} correlationId={problem.correlationId} onRetry={retry} />
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <Card
        title="Provisionner un triangle"
        description="L'argent à garder pour les sinistres déjà survenus, mais pas encore réglés."
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            starting.start({
              triangleCode: code,
              aPriori: aPriori.trim() === "" ? null : parsed,
            });
          }}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <SelectField
              label="Triangle"
              value={code}
              onChange={(event) => {
                setCode(event.target.value as TriangleCode);
              }}
              options={(triangles ?? []).map((item) => ({ value: item.code, label: item.name }))}
            />
            <TextField
              label="A priori par année"
              inputMode="decimal"
              hint="Charge finale attendue ; vide : la moyenne donnée par Chain-Ladder."
              value={aPriori}
              error={isAPrioriValid ? undefined : "Un montant positif, ou vide."}
              onChange={(event) => {
                setAPriori(event.target.value);
              }}
            />
          </div>
          <div>
            <Button
              type="submit"
              disabled={starting.isStarting || isRunning || !isAPrioriValid || triangles === null}
            >
              {starting.isStarting ? "Envoi…" : "Calculer la provision"}
            </Button>
          </div>
          {starting.problem !== null && (
            <Notice tone="error" title="Calcul refusé">
              {starting.problem.detail}
            </Notice>
          )}
          {job !== null && job.status !== "SUCCEEDED" && (
            <JobProgress
              title="Calcul de la provision"
              status={job.status}
              progress={job.progress}
              message={job.message}
              error={job.error}
              onCancel={cancel}
              isCancelling={isCancelling}
            />
          )}
        </form>
      </Card>
      {studies !== null && studies.length > 1 && (
        <div className="max-w-sm">
          <SelectField
            label="Étude affichée"
            value={chosen?.id ?? ""}
            onChange={(event) => {
              setChosenId(event.target.value);
            }}
            options={studies.map((item) => ({
              value: item.id,
              label: `${item.triangleName}, ${formatDateTime(item.createdAt)}`,
            }))}
          />
        </div>
      )}
      {studies !== null && studies.length === 0 && (
        <Card title="Mes études">
          <EmptyState
            title="Aucune étude"
            description="Choisissez un triangle : Chain-Ladder, Mack et Bornhuetter-Ferguson seront comparés."
          />
        </Card>
      )}
      {chosen !== null && <ReservingResult key={chosen.id} study={chosen} />}
      {studies === null && <Skeleton className="h-64 w-full" />}
    </div>
  );
}

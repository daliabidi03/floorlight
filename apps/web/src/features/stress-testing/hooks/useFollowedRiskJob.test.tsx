import { act, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { emitRealtime } from "@/test/fake-realtime";
import { fakeJob } from "@/test/fake-strategies";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { useFollowedRiskJob } from "./useFollowedRiskJob";

const JOB_ID = "job-rapide";

/** Un écran minimal qui suit le job et montre son état. */
function FollowedJob({ onFinished }: { onFinished: () => void }) {
  const { job } = useFollowedRiskJob(JOB_ID, onFinished);
  return (
    <p>
      {job?.status ?? "—"} {job?.resultId ?? ""}
    </p>
  );
}

describe("suivi d'un calcul long de risk-lab (ADR-002 D8)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("prévient la fin dès le message en direct, sans attendre la relecture de l'API", async () => {
    // L'API dit encore « en cours » : seul le message en direct annonce la fin. Constaté le
    // 20/11/2026 : l'écran partait vers le résultat sans relire la liste des tests
    stubPlatform({
      [`GET /api/v1/risk-lab/jobs/${JOB_ID}`]: () =>
        jsonResponse(
          200,
          fakeJob({ jobId: JOB_ID, kind: "stress_test", status: "RUNNING", progress: 40 }),
        ),
    });
    const onFinished = vi.fn<() => void>();
    renderWithQueryClient(<FollowedJob onFinished={onFinished} />);
    expect(await screen.findByText(/RUNNING/)).toBeInTheDocument();
    expect(onFinished).not.toHaveBeenCalled();

    act(() => {
      emitRealtime("/user/queue/jobs", {
        service: "risk-lab",
        jobId: JOB_ID,
        kind: "stress_test",
        status: "SUCCEEDED",
        progress: 100,
        message: "Terminé",
        resultId: "run-rapide",
      });
    });

    expect(screen.getByText(/SUCCEEDED run-rapide/)).toBeInTheDocument();
    expect(onFinished).toHaveBeenCalledTimes(1);
  });
});

import { describe, expect, it } from "vitest";

import { isFinished, parseJobMessage } from "./job-message";

describe("message de progression d'un job", () => {
  it("lit l'avancement envoyé par core-api", () => {
    const message = parseJobMessage(
      JSON.stringify({
        service: "market-engine",
        jobId: "j-1",
        kind: "backtest",
        status: "RUNNING",
        progress: 40,
        message: "Stratégie 2 sur 4",
        resultId: null,
      }),
    );

    expect(message?.progress).toBe(40);
    expect(message?.status).toBe("RUNNING");
  });

  it("ignore un message illisible ou incomplet", () => {
    expect(parseJobMessage("pas du json")).toBeNull();
    expect(parseJobMessage(JSON.stringify({ jobId: "j-1" }))).toBeNull();
  });

  it("sait quand un job est fini", () => {
    expect(isFinished("SUCCEEDED")).toBe(true);
    expect(isFinished("CANCELLED")).toBe(true);
    expect(isFinished("FAILED")).toBe(true);
    expect(isFinished("RUNNING")).toBe(false);
    expect(isFinished("QUEUED")).toBe(false);
  });
});

import { useMutation } from "@tanstack/react-query";

import { getGetBacktestReportUrl } from "@/shared/lib/api/generated/market-engine";
import { fetchFile } from "@/shared/lib/api/http-client";
import { toProblem } from "@/shared/lib/api/problem";
import { downloadBlob } from "@/shared/lib/download";

const PDF_MEDIA_TYPE = "application/pdf";

interface ReportedBacktest {
  id: string;
  symbol: string;
}

/**
 * Le rapport PDF d'un backtest (UI-09, ADR-021 D10) : rédigé par market-engine, avec les mêmes
 * mesures et les mêmes règles en français qu'à l'écran, puis téléchargé par le navigateur.
 */
export function useBacktestReport(backtest: ReportedBacktest) {
  const mutation = useMutation({
    mutationFn: async () => {
      const report = await fetchFile(getGetBacktestReportUrl(backtest.id), PDF_MEDIA_TYPE);
      downloadBlob(`backtest-${backtest.symbol}-rapport.pdf`, report);
    },
  });
  return {
    download: () => {
      mutation.mutate();
    },
    isPreparing: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error).detail,
  };
}

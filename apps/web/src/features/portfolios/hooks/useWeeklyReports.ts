import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  getGetWeeklyReportPdfUrl,
  getListWeeklyReportsQueryKey,
  produceWeeklyReport,
  useListWeeklyReports,
  type WeeklyReportResponse,
} from "@/shared/lib/api/generated/core-api";
import { ApiError, fetchFile } from "@/shared/lib/api/http-client";
import { toProblem } from "@/shared/lib/api/problem";
import { downloadBlob } from "@/shared/lib/download";

const PDF_MEDIA_TYPE = "application/pdf";

/** Mes rapports hebdomadaires, du plus récent au plus ancien (EXT-12). */
export function useWeeklyReports(isAllowed: boolean) {
  const query = useListWeeklyReports({ query: { enabled: isAllowed } });
  return {
    reports: query.data?.status === 200 ? query.data.data : null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

async function downloadReport(report: WeeklyReportResponse): Promise<void> {
  const file = await fetchFile(getGetWeeklyReportPdfUrl(report.id), PDF_MEDIA_TYPE);
  downloadBlob(`rapport-${report.firstDay}.pdf`, file);
}

/** Télécharger un rapport déjà produit, rédigé par market-engine à la demande. */
export function useWeeklyReportDownload(report: WeeklyReportResponse) {
  const mutation = useMutation({ mutationFn: () => downloadReport(report) });
  return {
    download: () => {
      mutation.mutate();
    },
    isPreparing: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error).detail,
  };
}

/** Le rapport de la semaine passée d'un portefeuille : produit au besoin, puis téléchargé. */
export function useLastWeekReport(portfolioId: string) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async () => {
      const response = await produceWeeklyReport(portfolioId);
      await downloadReport(response.data);
      void queryClient.invalidateQueries({ queryKey: getListWeeklyReportsQueryKey() });
    },
  });
  const failure = mutation.error;
  return {
    download: () => {
      mutation.mutate();
    },
    isPreparing: mutation.isPending,
    isTooRecent: failure instanceof ApiError && toProblem(failure).code === "PORTFOLIO_TOO_RECENT",
    problem: failure === null ? null : toProblem(failure).detail,
  };
}

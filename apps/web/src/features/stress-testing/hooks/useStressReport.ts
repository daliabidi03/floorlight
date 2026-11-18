import { useMutation } from "@tanstack/react-query";

import {
  getGetPublishedStressTestReportUrl,
  getGetStressTestReportUrl,
} from "@/shared/lib/api/generated/risk-lab";
import { fetchFile } from "@/shared/lib/api/http-client";
import { toProblem } from "@/shared/lib/api/problem";
import { downloadBlob } from "@/shared/lib/download";

const PDF_MEDIA_TYPE = "application/pdf";

/** Le rapport PDF d'un stress test (ST-RES-01), rédigé par risk-lab, téléchargé par le navigateur. */
export function useStressReport(runId: string, isPublished = false) {
  const mutation = useMutation({
    mutationFn: async () => {
      // Un test publié se lit par sa route en lecture seule (EXT-138) : le lecteur n'en est pas l'auteur
      const url = isPublished
        ? getGetPublishedStressTestReportUrl(runId)
        : getGetStressTestReportUrl(runId);
      const report = await fetchFile(url, PDF_MEDIA_TYPE);
      downloadBlob("stress-test-rapport.pdf", report);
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

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";

import { retryDelay, shouldRetry } from "@/shared/lib/api/retry-policy";
import { MotionProvider } from "@/shared/ui/motion/MotionProvider";
import { Toaster } from "@/shared/ui/Toaster";

const STALE_TIME_MS = 30_000;
/** Fournisseurs globaux : cache des requêtes (TanStack Query), système de mouvement et notifications. */
export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: STALE_TIME_MS,
            retry: shouldRetry,
            retryDelay,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <MotionProvider>
        {children}
        <Toaster />
      </MotionProvider>
    </QueryClientProvider>
  );
}

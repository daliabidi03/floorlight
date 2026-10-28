import type { AdminInstrumentResponse } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { useToastStore } from "@/shared/ui/toast-store";

import { useChangeInstrumentActivity } from "../hooks/useManagedInstruments";
import { ArchiveButton } from "./ArchiveButton";

/**
 * Archiver un instrument (retiré du catalogue et du fil des prix, rien n'est supprimé) ou le
 * réactiver : réversible, audité.
 */
export function InstrumentStatusButton({ instrument }: { instrument: AdminInstrumentResponse }) {
  const change = useChangeInstrumentActivity();
  const notify = useToastStore((state) => state.notify);
  const willArchive = instrument.isActive;

  return (
    <ArchiveButton
      isActive={instrument.isActive}
      target={instrument.symbol}
      isPending={change.isPending}
      onToggle={() => {
        change.mutate(
          {
            symbol: instrument.symbol,
            data: { isActive: !willArchive, version: instrument.version },
          },
          {
            onSuccess: () => {
              notify({
                tone: "success",
                title: willArchive ? "Instrument archivé" : "Instrument réactivé",
                description: willArchive
                  ? `${instrument.name} n'est plus coté ni affiché.`
                  : `${instrument.name} est de nouveau coté : le fil des prix suit dans la seconde.`,
              });
            },
            onError: (error) => {
              notify({
                tone: "error",
                title: "Action refusée",
                description: toProblem(error).detail,
              });
            },
          },
        );
      }}
    />
  );
}

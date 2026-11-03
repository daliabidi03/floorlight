import { Archive } from "lucide-react";

import type { CompetitionResponse } from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { Notice } from "@/shared/ui/Notice";

interface ArchiveCompetitionModalProps {
  competition: CompetitionResponse;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onArchive: () => void;
  isPending: boolean;
  problem: string | null;
}

/** Archiver un concours, après confirmation (ADR-026 D4) : rien n'est supprimé. */
export function ArchiveCompetitionModal({
  competition,
  open,
  onOpenChange,
  onArchive,
  isPending,
  problem,
}: ArchiveCompetitionModalProps) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`Archiver « ${competition.title} » ?`}
      description="Les élèves ne le verront plus dans l'Arène. Inscriptions, portefeuilles et classements sont gardés, et vous le voyez encore."
      trigger={
        <Button variant="secondary" icon={<Archive size={16} aria-hidden="true" />}>
          Archiver
        </Button>
      }
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => {
              onOpenChange(false);
            }}
          >
            Annuler
          </Button>
          <Button disabled={isPending} onClick={onArchive}>
            {isPending ? "Archivage…" : "Oui, archiver"}
          </Button>
        </>
      }
    >
      {problem !== null && (
        <Notice tone="error" title="Archivage refusé">
          {problem}
        </Notice>
      )}
    </Modal>
  );
}

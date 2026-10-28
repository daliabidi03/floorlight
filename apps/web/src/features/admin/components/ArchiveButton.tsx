import { Archive, ArchiveRestore } from "lucide-react";

import { Button } from "@/shared/ui/Button";

interface ArchiveButtonProps {
  isActive: boolean;
  /** Ce qui est archivé, pour le nom accessible : « Archiver KO ». */
  target: string;
  isPending: boolean;
  onToggle: () => void;
}

/** Archiver (réversible, rien n'est supprimé) ou réactiver un élément d'une liste d'administration. */
export function ArchiveButton({ isActive, target, isPending, onToggle }: ArchiveButtonProps) {
  const action = isActive ? "Archiver" : "Réactiver";
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={isPending}
      icon={
        isActive ? (
          <Archive size={16} aria-hidden="true" />
        ) : (
          <ArchiveRestore size={16} aria-hidden="true" />
        )
      }
      aria-label={`${action} ${target}`}
      onClick={onToggle}
    >
      {action}
    </Button>
  );
}

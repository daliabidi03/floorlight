import { BookOpen, FileDown, Play, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { formatDateTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { WorkspaceHeader } from "@/shared/ui/WorkspaceHeader";

import { useStressReport } from "../../hooks/useStressReport";

/** Le dernier test, pour l'export et l'heure du dernier calcul ; rien tant qu'aucun test n'existe. */
export interface HeaderRun {
  id: string;
  name: string;
  computedAt: string;
}

/** « Exporter le rapport » : le rapport PDF existant du test affiché (ST-RES-07). */
function ExportButton({ run, isPublished }: { run: HeaderRun; isPublished: boolean }) {
  const report = useStressReport(run.id, isPublished);
  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        variant="secondary"
        size="sm"
        icon={<FileDown size={16} aria-hidden="true" />}
        disabled={report.isPreparing}
        onClick={report.download}
      >
        {report.isPreparing ? "Préparation du rapport…" : "Exporter le rapport"}
        <span className="sr-only"> de {run.name}</span>
      </Button>
      {report.problem !== null && (
        <p role="alert" className="text-sm text-loss-text">
          {report.problem}
        </p>
      )}
    </div>
  );
}

/**
 * L'en-tête du terminal de risque (EXT-212) : le fil d'Ariane, le bouclier et le titre, la ligne
 * d'objectif de la page (EXT-62), l'heure du dernier calcul, le guide et la démonstration dans un
 * panneau, et le rapport PDF du test affiché, éteint tant qu'aucun test n'existe.
 */
export function TerminalHeader({
  title,
  run,
  isPublished = false,
  onOpenGuide,
  onNewTest,
  extraActions,
  currentCrumb,
  badges,
  isEntityTitle = false,
}: {
  title: string;
  run: HeaderRun | null;
  /** Lu dans « Stress tests publiés » : le rapport vient de la route en lecture seule. */
  isPublished?: boolean;
  onOpenGuide?: () => void;
  /** L'action principale quand un résultat est déjà affiché : ouvrir le formulaire (EXT-250). */
  onNewTest?: () => void;
  extraActions?: ReactNode;
  /** La page courante, après « Stress testing » (« Résultats », « Stress tests publiés »). */
  currentCrumb?: string;
  badges?: ReactNode;
  /** Le titre est le nom d'un objet (le scénario d'un test) : sa place est réservée (ADR-013 D9). */
  isEntityTitle?: boolean;
}) {
  const timezone = usePreferencesStore((state) => state.timezone);
  // Le lien vers le terminal, seulement pour un rôle qui peut l'ouvrir (le serveur décide, l'écran masque)
  const canOpenTerminal = useCurrentUser().hasPermission("stress_test:run");
  const trail =
    currentCrumb === undefined
      ? [{ label: "Risques" }, { label: "Stress testing" }]
      : [
          { label: "Risques" },
          canOpenTerminal
            ? { label: "Stress testing", to: "/stress-testing" }
            : { label: "Stress testing" },
          { label: currentCrumb },
        ];
  return (
    <WorkspaceHeader
      trail={trail}
      icon={<ShieldCheck size={30} />}
      iconTone="gain"
      title={title}
      isEntityTitle={isEntityTitle}
      {...(badges === undefined ? {} : { badges })}
      actions={
        <div className="flex flex-col items-start gap-2 md:items-end">
          <div className="flex flex-wrap items-start gap-3">
            {extraActions}
            {onOpenGuide !== undefined && (
              <Button
                variant="secondary"
                size="sm"
                icon={<BookOpen size={16} aria-hidden="true" />}
                onClick={onOpenGuide}
              >
                Guide
              </Button>
            )}
            {run === null ? (
              <Button
                variant="secondary"
                size="sm"
                icon={<FileDown size={16} aria-hidden="true" />}
                disabled
                title="Aucun stress test encore : le rapport viendra avec le premier."
              >
                Exporter le rapport
              </Button>
            ) : (
              <ExportButton run={run} isPublished={isPublished} />
            )}
            {onNewTest !== undefined && (
              <Button size="sm" icon={<Play size={16} aria-hidden="true" />} onClick={onNewTest}>
                Nouveau test
              </Button>
            )}
          </div>
          {run !== null && (
            <p className="text-xs text-text-muted">
              Dernier calcul :{" "}
              <time className="font-numeric text-text" dateTime={run.computedAt}>
                {formatDateTime(run.computedAt, timezone)}
              </time>
            </p>
          )}
        </div>
      }
    />
  );
}

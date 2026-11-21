import { BookOpen, ChevronRight, FileDown, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { formatDateTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { PageHeader } from "@/shared/ui/PageHeader";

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
  return (
    <div className="flex flex-col gap-3">
      <nav aria-label="Fil d'Ariane">
        <ol className="flex flex-wrap items-center gap-1.5 text-sm text-text-muted">
          <li>
            <Link to="/dashboard" className="hover:text-text hover:underline">
              Accueil
            </Link>
          </li>
          <li aria-hidden="true">
            <ChevronRight size={14} />
          </li>
          <li>Risk & Quant Lab</li>
          <li aria-hidden="true">
            <ChevronRight size={14} />
          </li>
          {currentCrumb === undefined ? (
            <li aria-current="page" className="text-accent-text">
              Stress testing
            </li>
          ) : (
            <>
              <li>
                {canOpenTerminal ? (
                  <Link to="/stress-testing" className="hover:text-text hover:underline">
                    Stress testing
                  </Link>
                ) : (
                  "Stress testing"
                )}
              </li>
              <li aria-hidden="true">
                <ChevronRight size={14} />
              </li>
              <li aria-current="page" className="text-accent-text">
                {currentCrumb}
              </li>
            </>
          )}
        </ol>
      </nav>
      <PageHeader
        title={
          <span className="flex items-center gap-4">
            <span
              aria-hidden="true"
              className="flex size-14 shrink-0 items-center justify-center rounded-card border border-border bg-surface-2 text-gain-text"
            >
              <ShieldCheck size={30} />
            </span>
            {title}
          </span>
        }
        isDataFirst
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
                  Guide & Documentation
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
    </div>
  );
}

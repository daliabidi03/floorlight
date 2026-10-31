import { Settings2 } from "lucide-react";
import { useRef, useState } from "react";
import { useSearchParams } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { useLiveValuation } from "@/features/portfolios/hooks/useLiveValuation";
import { usePortfolioPositions, usePortfolios } from "@/features/portfolios/hooks/usePortfolios";
import { classNames } from "@/shared/lib/class-names";
import { toProblem } from "@/shared/lib/api/problem";
import { GLASS_CARD } from "@/shared/lib/surface";
import { Button } from "@/shared/ui/Button";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { GlassSurface } from "@/shared/ui/GlassSurface";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useDashboard } from "../hooks/useDashboard";
import {
  addableWidgets,
  addWidget,
  moveWidget,
  removeWidget,
  rowWidths,
  type WidgetCode,
} from "../utils/dashboard-layout";
import { DashboardHero } from "./DashboardHero";
import { DashboardHeroPlaceholder } from "./DashboardHeroPlaceholder";
import { DashboardWidgetView, type PortfolioStatus } from "./DashboardWidgetView";
import { SessionSummary } from "./SessionSummary";
import { WidgetFrame } from "./WidgetFrame";

/**
 * La valeur du portefeuille affiché suit les cours : à chaque prix reçu d'un instrument détenu, le
 * serveur la recalcule (UI-03). Un composant sans rendu, monté seulement avec un portefeuille.
 */
function LiveValuation({ portfolioId }: { portfolioId: string }) {
  const { positions } = usePortfolioPositions(portfolioId, "OPEN");
  useLiveValuation(portfolioId, positions?.map((position) => position.symbol) ?? []);
  return null;
}

/**
 * Tableau de bord vitrine (UI-02, ADR-013 D6) : un en-tête avec la valeur du portefeuille et la
 * séance, puis les widgets choisis par l'utilisateur, dans son ordre, sur une grille de deux
 * colonnes ; la disposition par défaut de son rôle tant qu'il n'a rien changé.
 */
export function DashboardPage() {
  const { hasPermission } = useCurrentUser();
  const canManagePortfolios = hasPermission("portfolio:manage");
  const portfolioList = usePortfolios(canManagePortfolios);
  const { portfolios } = portfolioList;
  const [search, setSearch] = useSearchParams();
  const { dashboard, isLoading, error, retry, isSaving, save, restoreDefault } = useDashboard();
  const [isEditing, setIsEditing] = useState(false);
  const [toAdd, setToAdd] = useState<WidgetCode | "">("");
  // Lu au moment du lâcher, pas au rendu : un lâcher rapide ne voit jamais une valeur périmée
  const draggedIndex = useRef<number | null>(null);
  const problem = error === null ? null : toProblem(error);

  const owned = canManagePortfolios ? (portfolios ?? []) : [];
  // Tant que la liste n'est pas arrivée, « aucun portefeuille » serait faux : on attend
  const portfolioStatus: PortfolioStatus = !canManagePortfolios
    ? "ready"
    : portfolioList.error !== null
      ? "failed"
      : portfolios === null
        ? "pending"
        : "ready";
  const portfolio = owned.find((found) => found.id === search.get("portfolio")) ?? owned[0] ?? null;
  const shown = dashboard?.widgets.map((widget) => widget.code) ?? [];
  const addable = dashboard === null ? [] : addableWidgets(dashboard.available, shown);
  const chosen = toAdd !== "" && addable.some((widget) => widget.code === toAdd) ? toAdd : "";
  const widths = rowWidths(shown);

  return (
    <GlassSurface>
      <div className="relative isolate flex flex-col gap-6">
        {/* Fond en dégradé doux du tableau « verre » (refonte 2, ADR-022 D9), derrière les cartes */}
        <div
          aria-hidden="true"
          className="dashboard-backdrop pointer-events-none absolute -inset-x-4 -top-4 bottom-0 -z-10 rounded-dialog md:-inset-x-6 md:-top-6"
        />
        <PageHeader
          title={
            canManagePortfolios
              ? "Comment va mon portefeuille ?"
              : "Que se passe-t-il sur les marchés ?"
          }
          description="Vos widgets, dans votre ordre : ajoutez, retirez ou déplacez-les avec « Personnaliser »."
          actions={
            <>
              {owned.length > 1 && portfolio !== null && (
                <SelectField
                  label="Portefeuille affiché"
                  value={portfolio.id}
                  onChange={(event) => {
                    setSearch({ portfolio: event.target.value });
                  }}
                  options={owned.map((found) => ({ value: found.id, label: found.name }))}
                />
              )}
              {dashboard !== null && (
                <Button
                  variant="secondary"
                  icon={<Settings2 size={16} aria-hidden="true" />}
                  aria-pressed={isEditing}
                  onClick={() => {
                    setIsEditing(!isEditing);
                  }}
                >
                  {isEditing ? "Terminer" : "Personnaliser"}
                </Button>
              )}
            </>
          }
        />

        {portfolioStatus === "pending" && <DashboardHeroPlaceholder />}
        {portfolio !== null && (
          <>
            <LiveValuation portfolioId={portfolio.id} />
            <DashboardHero portfolio={portfolio} />
          </>
        )}
        {portfolio === null && portfolioStatus !== "pending" && (
          <section aria-label="Séance" className={classNames("rounded-card p-6", GLASS_CARD)}>
            <SessionSummary />
          </section>
        )}

        {isEditing && dashboard !== null && (
          <section
            aria-label="Personnaliser le tableau de bord"
            className={classNames("flex flex-wrap items-end gap-3 rounded-card p-4", GLASS_CARD)}
          >
            <p className="w-full text-sm text-text-muted">
              Glissez un widget pour le déplacer, ou utilisez Monter et Descendre. Chaque changement
              est enregistré.
            </p>
            <SelectField
              label="Widget à ajouter"
              value={chosen}
              onChange={(event) => {
                setToAdd(event.target.value as WidgetCode | "");
              }}
              options={[
                {
                  value: "",
                  label:
                    addable.length === 0 ? "Tous les widgets sont affichés" : "Choisir un widget",
                },
                ...addable.map((widget) => ({ value: widget.code, label: widget.label })),
              ]}
            />
            <Button
              disabled={chosen === "" || isSaving}
              onClick={() => {
                if (chosen !== "") {
                  save(addWidget(shown, chosen));
                  setToAdd("");
                }
              }}
            >
              Ajouter
            </Button>
            <Button
              variant="ghost"
              disabled={dashboard.isDefault || isSaving}
              onClick={restoreDefault}
            >
              Revenir à la disposition par défaut
            </Button>
          </section>
        )}

        {isLoading && (
          <div aria-busy="true" className="flex flex-col gap-4">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        )}
        {problem !== null && (
          <ErrorState
            message={problem.detail}
            correlationId={problem.correlationId}
            onRetry={retry}
          />
        )}
        {dashboard !== null && dashboard.widgets.length === 0 && (
          <EmptyState
            title="Votre tableau de bord est vide"
            description="Ajoutez les widgets qui vous intéressent avec « Personnaliser », ou revenez à la disposition par défaut."
          />
        )}
        {dashboard !== null && dashboard.widgets.length > 0 && (
          <ol
            aria-label="Widgets du tableau de bord"
            className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2"
          >
            {dashboard.widgets.map((widget, index) => (
              <WidgetFrame
                key={widget.code}
                className={classNames(widths[index] === "full" && "lg:col-span-2")}
                label={widget.label}
                index={index}
                count={dashboard.widgets.length}
                isEditing={isEditing}
                onMove={(from, to) => {
                  save(moveWidget(shown, from, to));
                }}
                onRemove={() => {
                  save(removeWidget(shown, widget.code));
                }}
                onDragStart={() => {
                  draggedIndex.current = index;
                }}
                onDrop={() => {
                  if (draggedIndex.current !== null) {
                    save(moveWidget(shown, draggedIndex.current, index));
                  }
                  draggedIndex.current = null;
                }}
              >
                <DashboardWidgetView
                  code={widget.code}
                  portfolio={portfolio}
                  portfolioStatus={portfolioStatus}
                  onRetryPortfolios={portfolioList.retry}
                />
              </WidgetFrame>
            ))}
          </ol>
        )}
      </div>
    </GlassSurface>
  );
}

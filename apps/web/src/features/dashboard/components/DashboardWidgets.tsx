import { Settings2 } from "lucide-react";
import { useRef, useState } from "react";

import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { toProblem } from "@/shared/lib/api/problem";
import { GLASS_CARD, QuietCardsContext } from "@/shared/lib/surface";
import { Button } from "@/shared/ui/Button";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useDashboard } from "../hooks/useDashboard";
import {
  addableWidgets,
  addWidget,
  moveWidget,
  PORTFOLIO_WIDGETS,
  removeWidget,
  rowWidths,
  type WidgetCode,
} from "../utils/dashboard-layout";
import { DashboardWidgetView, type PortfolioStatus } from "./DashboardWidgetView";
import { WidgetFrame } from "./WidgetFrame";

/**
 * Les widgets choisis par l'utilisateur (UI-02, ADR-013 D6), dans son ordre, sur une grille de deux
 * colonnes ; la disposition par défaut de son rôle tant qu'il n'a rien changé. « Personnaliser »
 * ajoute, déplace et retire. Au tableau de bord, c'est l'onglet « Mes widgets » (EXT-89).
 */
export function DashboardWidgets({
  portfolio,
  portfolioStatus,
  hasNoPortfolio,
  onRetryPortfolios,
}: {
  portfolio: PortfolioResponse | null;
  portfolioStatus: PortfolioStatus;
  hasNoPortfolio: boolean;
  onRetryPortfolios: () => void;
}) {
  const { dashboard, isLoading, error, retry, isSaving, save, restoreDefault } = useDashboard();
  const [isEditing, setIsEditing] = useState(false);
  const [toAdd, setToAdd] = useState<WidgetCode | "">("");
  // Lu au moment du lâcher, pas au rendu : un lâcher rapide ne voit jamais une valeur périmée
  const draggedIndex = useRef<number | null>(null);
  const problem = error === null ? null : toProblem(error);
  const widgets = (dashboard?.widgets ?? []).filter(
    (widget) => isEditing || !hasNoPortfolio || !PORTFOLIO_WIDGETS.includes(widget.code),
  );
  const shown = widgets.map((widget) => widget.code);
  const addable = dashboard === null ? [] : addableWidgets(dashboard.available, shown);
  const chosen = toAdd !== "" && addable.some((widget) => widget.code === toAdd) ? toAdd : "";
  const widths = rowWidths(shown);

  return (
    <div className="flex flex-col gap-6">
      {dashboard !== null && (
        <div className="flex justify-end">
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
        </div>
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
      {dashboard !== null && widgets.length > 0 && (
        <QuietCardsContext.Provider value={!isEditing}>
          <ol
            aria-label="Widgets du tableau de bord"
            className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2"
          >
            {widgets.map((widget, index) => (
              <WidgetFrame
                key={widget.code}
                className={classNames(widths[index] === "full" && "lg:col-span-2")}
                label={widget.label}
                index={index}
                count={widgets.length}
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
                  onRetryPortfolios={onRetryPortfolios}
                />
              </WidgetFrame>
            ))}
          </ol>
        </QuietCardsContext.Provider>
      )}
    </div>
  );
}

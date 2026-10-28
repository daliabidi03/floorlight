import { Settings2 } from "lucide-react";
import { useRef, useState } from "react";
import { useSearchParams } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { usePortfolios } from "@/features/portfolios/hooks/usePortfolios";
import { toProblem } from "@/shared/lib/api/problem";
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
  removeWidget,
  type WidgetCode,
} from "../utils/dashboard-layout";
import { DashboardWidgetView } from "./DashboardWidgetView";
import { WidgetFrame } from "./WidgetFrame";

/**
 * Tableau de bord personnalisé (UI-02) : les widgets choisis par l'utilisateur, dans son ordre, sur
 * le portefeuille de son choix ; la disposition par défaut de son rôle tant qu'il n'a rien changé.
 */
export function DashboardPage() {
  const { hasPermission } = useCurrentUser();
  const canManagePortfolios = hasPermission("portfolio:manage");
  const { portfolios } = usePortfolios(canManagePortfolios);
  const [search, setSearch] = useSearchParams();
  const { dashboard, isLoading, error, retry, isSaving, save, restoreDefault } = useDashboard();
  const [isEditing, setIsEditing] = useState(false);
  const [toAdd, setToAdd] = useState<WidgetCode | "">("");
  // Lu au moment du lâcher, pas au rendu : un lâcher rapide ne voit jamais une valeur périmée
  const draggedIndex = useRef<number | null>(null);
  const problem = error === null ? null : toProblem(error);

  const owned = canManagePortfolios ? (portfolios ?? []) : [];
  const portfolio = owned.find((found) => found.id === search.get("portfolio")) ?? owned[0] ?? null;
  const shown = dashboard?.widgets.map((widget) => widget.code) ?? [];
  const addable = dashboard === null ? [] : addableWidgets(dashboard.available, shown);
  const chosen = toAdd !== "" && addable.some((widget) => widget.code === toAdd) ? toAdd : "";

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl">Comment va mon portefeuille ?</h1>
          <p className="mt-2 text-text-muted">
            Vos widgets, dans votre ordre : ajoutez, retirez ou déplacez-les avec « Personnaliser ».
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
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
        </div>
      </header>

      {isEditing && dashboard !== null && (
        <section
          aria-label="Personnaliser le tableau de bord"
          className="flex flex-wrap items-end gap-3 rounded-card border border-border bg-surface-1 p-4"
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
        <ol aria-label="Widgets du tableau de bord" className="flex min-w-0 flex-col gap-6">
          {dashboard.widgets.map((widget, index) => (
            <WidgetFrame
              key={widget.code}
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
              <DashboardWidgetView code={widget.code} label={widget.label} portfolio={portfolio} />
            </WidgetFrame>
          ))}
        </ol>
      )}
    </div>
  );
}

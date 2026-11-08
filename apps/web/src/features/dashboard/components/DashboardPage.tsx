import { Settings2 } from "lucide-react";
import { useRef, useState } from "react";
import { useSearchParams } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { useLiveValuation } from "@/features/portfolios/hooks/useLiveValuation";
import { usePortfolioPositions, usePortfolios } from "@/features/portfolios/hooks/usePortfolios";
import { classNames } from "@/shared/lib/class-names";
import { toProblem } from "@/shared/lib/api/problem";
import { GLASS_CARD, QuietCardsContext } from "@/shared/lib/surface";
import { Button } from "@/shared/ui/Button";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { TourInvitation } from "@/features/tour/components/TourInvitation";
import { PageHeader } from "@/shared/ui/PageHeader";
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
import { AdminBriefing } from "./AdminBriefing";
import { BriefingPanel } from "./BriefingPanel";
import { DashboardGuide } from "./DashboardGuide";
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
  const isSupervisor = hasPermission("supervision:read");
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
  // Sans portefeuille, huit cartes vides répéteraient la même chose : une seule invitation suffit
  const hasNoPortfolio = canManagePortfolios && portfolioStatus === "ready" && portfolio === null;
  const widgets = (dashboard?.widgets ?? []).filter(
    (widget) => isEditing || !hasNoPortfolio || !PORTFOLIO_WIDGETS.includes(widget.code),
  );
  const shown = widgets.map((widget) => widget.code);
  const addable = dashboard === null ? [] : addableWidgets(dashboard.available, shown);
  const chosen = toAdd !== "" && addable.some((widget) => widget.code === toAdd) ? toAdd : "";
  const widths = rowWidths(shown);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={
          isSupervisor
            ? "Comment va la plateforme ?"
            : canManagePortfolios && !hasNoPortfolio
              ? "Comment va mon portefeuille ?"
              : "Que se passe-t-il sur les marchés ?"
        }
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
      {isSupervisor && <AdminBriefing />}
      {portfolioStatus === "pending" && <DashboardHeroPlaceholder />}
      {portfolio !== null && (
        <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <DashboardHero portfolio={portfolio} />
          <BriefingPanel portfolio={portfolio} />
        </div>
      )}
      {portfolio !== null && <LiveValuation portfolioId={portfolio.id} />}
      {!isSupervisor && !canManagePortfolios && (
        <section aria-label="Séance" className={classNames("rounded-card p-6", GLASS_CARD)}>
          <SessionSummary />
        </section>
      )}
      {!isSupervisor && hasNoPortfolio && (
        <section
          aria-label="Premier portefeuille"
          className={classNames(
            "flex flex-wrap items-center justify-between gap-4 rounded-card p-6",
            GLASS_CARD,
          )}
        >
          <p className="max-w-xl text-text">
            Ouvrez un portefeuille virtuel : ce tableau de bord suivra sa valeur, ses risques et ce
            qui bouge pour vous.
          </p>
          <ButtonLink to="/portfolios">Ouvrir un portefeuille</ButtonLink>
        </section>
      )}
      {/* L'invitation à la visite vient après l'essentiel : sur tablette, la valeur du portefeuille
      arrivait vers 1 050 px (critique à 768 px, ADR-049 D6) */}
      <TourInvitation />
      <DashboardGuide isAdmin={isSupervisor} />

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
                  onRetryPortfolios={portfolioList.retry}
                />
              </WidgetFrame>
            ))}
          </ol>
        </QuietCardsContext.Provider>
      )}
    </div>
  );
}

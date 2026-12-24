import { useContext } from "react";
import { useSearchParams } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { useLiveValuation } from "@/features/portfolios/hooks/useLiveValuation";
import { usePortfolioPositions, usePortfolios } from "@/features/portfolios/hooks/usePortfolios";
import { TourInvitation } from "@/features/tour/components/TourInvitation";
import { classNames } from "@/shared/lib/class-names";
import { GLASS_CARD, QuietCardsContext } from "@/shared/lib/surface";
import { useUrlTab } from "@/shared/lib/use-url-tab";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { PageSectionContext } from "@/shared/ui/page-section";
import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Tabs } from "@/shared/ui/Tabs";

import { useLearnerJourney } from "../hooks/useLearnerJourney";
import type { WidgetCode } from "../utils/dashboard-layout";
import { dashboardRoleOf, firstNameOf } from "../utils/dashboard-role";
import { quickActionsOf, ROLE_PURPOSES, ROLE_SPACES } from "../utils/role-dashboards";
import { AdminBriefing } from "./AdminBriefing";
import { AdminStatusStrip } from "./AdminStatusStrip";
import { AdminOverview } from "./AdminOverview";
import { AnalystDashboard } from "./AnalystDashboard";
import { AnalystStatusStrip } from "./AnalystStatusStrip";
import { CommandPost } from "./CommandPost";
import { DashboardContext } from "./DashboardContext";
import { CommandCenterView } from "./command-center/CommandCenterView";
import { LearnerExploration } from "./command-center/LearnerExploration";
import { DashboardGuide } from "./DashboardGuide";
import { DashboardHeroPlaceholder } from "./DashboardHeroPlaceholder";
import { DashboardWidgets } from "./DashboardWidgets";
import { DashboardToolbar } from "./DashboardToolbar";
import { DeferredWidgets } from "./DeferredWidgets";
import { FoldedWidgets } from "./FoldedWidgets";
import { DashboardWidgetView, type PortfolioStatus } from "./DashboardWidgetView";
import { InstructorStatusStrip } from "./InstructorStatusStrip";
import { InstructorDashboard } from "./InstructorDashboard";
import { LearnerJourneyRow } from "./LearnerJourneyRow";
import { QuickActions } from "./QuickActions";
import { RoleBadge } from "./RoleBadge";
import { RolePreviewLinks } from "./RolePreviewLinks";

/** Les actions rapides de l'apprenant : sa prochaine leçon et le concours qu'il peut rejoindre. */
function LearnerQuickActions() {
  const { academy, arena } = useLearnerJourney();
  const arenaTarget = arena?.mine ?? arena?.joinable ?? null;
  return (
    <QuickActions
      actions={quickActionsOf(
        "TRADER",
        academy?.next?.to ?? "/academy",
        arenaTarget === null ? "/arena" : `/arena/competitions/${arenaTarget.id}`,
        arena?.mine != null,
      )}
    />
  );
}
/** La vue détaillée d'avant le Command Center, dans l'adresse (`?vue=detail`). */
const VIEW_PARAM = "vue";
const DETAILED_VIEW = "detail";
/** Les onglets du tableau de bord d'un portefeuille (EXT-89), dans l'adresse (`?onglet=`). */
const TABS = ["apercu", "positions", "marches", "widgets"] as const;
/** Les widgets montrés tels quels dans les onglets Positions et Marchés. */
const POSITION_WIDGETS: WidgetCode[] = ["POSITIONS", "RISK_ALERTS", "POSITION_NEWS", "ALLOCATION"];
const MARKET_WIDGETS: WidgetCode[] = [
  "MARKETS_PLANET",
  "WATCHLIST",
  "MARKET_HEATMAP",
  "NEWS",
  "MACRO_INDICATORS",
  "ECONOMIC_CALENDAR",
];

/**
 * La valeur du portefeuille affiché suit les cours : à chaque prix reçu d'un instrument détenu, le
 * serveur la recalcule (UI-03). Un composant sans rendu, monté seulement avec un portefeuille.
 */
function LiveValuation({ portfolioId }: { portfolioId: string }) {
  const { positions } = usePortfolioPositions(portfolioId, "OPEN");
  useLiveValuation(portfolioId, positions?.map((position) => position.symbol) ?? []);
  return null;
}

/** Des widgets choisis, montrés dans un onglet, sans personnalisation. */
function WidgetSet({
  codes,
  portfolio,
  portfolioStatus,
  onRetryPortfolios,
}: {
  codes: WidgetCode[];
  portfolio: Parameters<typeof DashboardWidgetView>[0]["portfolio"];
  portfolioStatus: PortfolioStatus;
  onRetryPortfolios: () => void;
}) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
      {codes.map((code) => (
        <div key={code} className="min-w-0">
          <DashboardWidgetView
            code={code}
            portfolio={portfolio}
            portfolioStatus={portfolioStatus}
            onRetryPortfolios={onRetryPortfolios}
          />
        </div>
      ))}
    </div>
  );
}

/**
 * Tableau de bord (UI-02, EXT-89, ADR-065) : l'en-tête commun, la ligne de contexte (portefeuille et
 * badges), puis des onglets soulignés. « Vue d'ensemble » : la carte gain / perte et la valeur du
 * portefeuille côte à côte, la bande des indicateurs, les derniers ordres et ce qui compte
 * maintenant. Positions, Marchés et les widgets personnalisables ont leur onglet : rien de ce qui
 * existait ne disparaît. Sans portefeuille (administrateur, formateur, analyste), les widgets.
 */
export function DashboardPage() {
  const { account, hasPermission } = useCurrentUser();
  const role = dashboardRoleOf(account?.roles ?? []);
  const canManagePortfolios = hasPermission("portfolio:manage");
  const isSupervisor = role === "ADMIN" && hasPermission("supervision:read");
  const section = useContext(PageSectionContext);
  const [search, setSearch] = useSearchParams();
  // Le Command Center (EXT-243, partie B) est la vue par défaut ; la vue détaillée d'avant reste à
  // un lien (« rien de ce qu'un rôle voit n'est perdu ») et ne lit ses portefeuilles qu'ouverte
  const isDetailed = search.get(VIEW_PARAM) === DETAILED_VIEW;
  const portfolioList = usePortfolios(canManagePortfolios && isDetailed);
  const { portfolios } = portfolioList;
  const [tab, selectTab] = useUrlTab(TABS);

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
  const hasNoPortfolio = canManagePortfolios && portfolioStatus === "ready" && portfolio === null;
  const choosePortfolio = (portfolioId: string) => {
    setSearch((current) => {
      const next = new URLSearchParams(current);
      next.set("portfolio", portfolioId);
      return next;
    });
  };
  const widgets = (
    <DashboardWidgets
      portfolio={portfolio}
      portfolioStatus={portfolioStatus}
      hasNoPortfolio={hasNoPortfolio}
      onRetryPortfolios={portfolioList.retry}
    />
  );

  // Le contenu propre au rôle : ouvert dans la vue détaillée, replié au Command Center
  const roleSpace = isSupervisor ? (
    <>
      {/* Au Command Center, la bande d'état le dit déjà, avant les marchés */}
      {isDetailed && <AdminBriefing />}
      <AdminOverview />
      {/* Au Command Center, « Aperçu par rôle » est déjà dans l'en-tête */}
      {isDetailed && <RolePreviewLinks />}
    </>
  ) : role === "INSTRUCTOR" ? (
    <InstructorDashboard />
  ) : role === "ANALYST" ? (
    <AnalystDashboard />
  ) : null;

  const portfolioSection = (shown: NonNullable<typeof portfolio>) => (
    <>
      <LiveValuation portfolioId={shown.id} />
      <DashboardContext portfolios={owned} portfolio={shown} onChoose={choosePortfolio} />
      <Tabs
        label="Parties du tableau de bord"
        value={tab}
        onValueChange={selectTab}
        items={[
          {
            value: "apercu",
            label: "Poste de commande",
            // Le Poste de commande (EXT-202) : quatre chiffres, puis trois rangées sur 12 colonnes
            content: <CommandPost portfolio={shown} />,
          },
          {
            value: "positions",
            label: "Positions",
            content: (
              <WidgetSet
                codes={POSITION_WIDGETS}
                portfolio={shown}
                portfolioStatus={portfolioStatus}
                onRetryPortfolios={portfolioList.retry}
              />
            ),
          },
          {
            value: "marches",
            label: "Marchés",
            content: (
              <WidgetSet
                codes={MARKET_WIDGETS}
                portfolio={shown}
                portfolioStatus={portfolioStatus}
                onRetryPortfolios={portfolioList.retry}
              />
            ),
          },
          { value: "widgets", label: "Mes widgets", content: widgets },
        ]}
      />
    </>
  );

  return (
    // Les données d'abord (EXT-134) : au tableau de bord, chaque description de carte passe derrière ⓘ
    <QuietCardsContext.Provider value>
      <div
        className={
          // Écran de portable bas : la première carte commence avant 200 px (EXT-243, B.9)
          isDetailed
            ? "flex flex-col gap-6"
            : "flex flex-col gap-5 lg:[@media(max-height:800px)]:-mt-4 lg:[@media(max-height:800px)]:gap-3"
        }
      >
        {/* La rubrique est déjà dans la barre du haut : le Pouls des marchés monte de 20 px (EXT-243, B.9) */}
        <PageSectionContext.Provider value={isDetailed ? section : null}>
          <PageHeader
            title={
              account === null ? "Tableau de bord" : `Bonjour, ${firstNameOf(account.displayName)}`
            }
            badges={<RoleBadge role={role} />}
            purpose={ROLE_PURPOSES[role]}
            actions={
              <>
                {isDetailed &&
                  (role === "TRADER" ? (
                    <LearnerQuickActions />
                  ) : (
                    <QuickActions actions={quickActionsOf(role)} />
                  ))}
                {!isDetailed && role !== "TRADER" && (
                  <QuickActions actions={quickActionsOf(role)} />
                )}
                <ButtonLink
                  variant="secondary"
                  size="sm"
                  to={isDetailed ? "/dashboard" : `/dashboard?${VIEW_PARAM}=${DETAILED_VIEW}`}
                >
                  {isDetailed ? "Vue simple" : "Vue détaillée"}
                </ButtonLink>
              </>
            }
          />
        </PageSectionContext.Provider>
        {!isDetailed && (
          <>
            {isSupervisor && <AdminStatusStrip />}
            {role === "ANALYST" && <AnalystStatusStrip />}
            {role === "INSTRUCTOR" && <InstructorStatusStrip />}
            <CommandCenterView
              role={role}
              roleContent={
                role !== "TRADER" &&
                roleSpace !== null && (
                  // Hors du premier écran, l'espace du rôle se lit à l'ouverture : le tableau de bord
                  // garde 8 requêtes au plus (EXT-243, B.7) ; la vue détaillée le montre ouvert
                  <FoldedWidgets label={ROLE_SPACES[role]}>{roleSpace}</FoldedWidgets>
                )
              }
            />
            <TourInvitation />
          </>
        )}
        {isDetailed && (
          <>
            {/* La période, l'heure de la dernière mise à jour et « Actualiser » (EXT-201) */}
            <DashboardToolbar />
            {roleSpace}
            {role === "TRADER" && <LearnerJourneyRow />}
            {role === "TRADER" && <LearnerExploration portfolioId={search.get("portfolio")} />}
            {portfolioStatus === "pending" && <DashboardHeroPlaceholder />}
            {/* La panne se dit hors du repli « Mes widgets » : jamais un tableau de bord muet (CLAUDE.md §12) */}
            {portfolioStatus === "failed" && (
              <ErrorState
                message="Vos portefeuilles ne se sont pas chargés : le tableau de bord ne peut pas montrer leurs chiffres."
                onRetry={portfolioList.retry}
              />
            )}
            {portfolio !== null &&
              (isSupervisor ? (
                // L'administrateur supervise d'abord : son portefeuille d'exemple est replié, lu à
                // l'ouverture seulement (NFR-01), sauf si le lien nomme un onglet ou un portefeuille
                search.has("onglet") || search.has("portfolio") ? (
                  portfolioSection(portfolio)
                ) : (
                  // Replié (EXT-205) : le tableau de bord de l'administrateur reste celui de la plateforme
                  <FoldedWidgets label="Portefeuille d'exemple">
                    {portfolioSection(portfolio)}
                  </FoldedWidgets>
                )
              ) : (
                portfolioSection(portfolio)
              ))}
            {!isSupervisor && hasNoPortfolio && (
              <section
                aria-label="Premier portefeuille"
                className={classNames(
                  "flex flex-wrap items-center justify-between gap-4 rounded-card p-6",
                  GLASS_CARD,
                )}
              >
                <p className="max-w-xl text-text">
                  Ouvrez un portefeuille virtuel pour le suivre ici.
                </p>
                <ButtonLink to="/portfolios">Ouvrir un portefeuille</ButtonLink>
              </section>
            )}
            {/* L'invitation à la visite vient après l'essentiel (critique à 768 px, ADR-049 D6) */}
            <TourInvitation />
            <DashboardGuide isAdmin={isSupervisor} />
            {/* Sans portefeuille, les widgets de marché sont repliés : ils sont sur Marchés (EXT-201) */}
            {portfolio === null && portfolioStatus !== "pending" && (
              <FoldedWidgets>
                <DeferredWidgets>{widgets}</DeferredWidgets>
              </FoldedWidgets>
            )}
          </>
        )}
      </div>
    </QuietCardsContext.Provider>
  );
}

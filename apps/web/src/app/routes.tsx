import { type ComponentType, lazy, Suspense } from "react";
import { Navigate, type RouteObject } from "react-router";

import { loadSocialProviders } from "@/features/auth/api/load-social-providers";
import { RequireAuth } from "@/features/auth/components/RequireAuth";
import { RequirePermission } from "@/features/auth/components/RequirePermission";
import { HomePage } from "@/features/home/components/HomePage";

import { AppShell } from "./layout/AppShell";
import { AuthLayout } from "./layout/AuthLayout";
import { MOVED_SCREENS } from "./moved-routes";
import { PublicLayout } from "./layout/PublicLayout";
import { SessionAwareLayout } from "./layout/SessionAwareLayout";
import { ALL_SCREENS, type Screen } from "./navigation";
import { NotFoundPage } from "./NotFoundPage";
import { PageLoading } from "./PageLoading";
import { PlannedScreen } from "./PlannedScreen";
import { RouteErrorPage } from "./RouteErrorPage";
import { SessionAwareScreen } from "./SessionAwareScreen";

type ScreenLoader = () => Promise<ComponentType>;

/**
 * Écrans déjà construits, chargés à la demande : chaque écran devient un fichier JavaScript
 * séparé, téléchargé seulement quand on l'ouvre. Tous les autres affichent <PlannedScreen>.
 */
const BUILT_SCREENS: Record<string, ScreenLoader> = {
  "/dashboard": async () =>
    (await import("@/features/dashboard/components/DashboardPage")).DashboardPage,
  "/markets": async () => (await import("@/features/markets/components/MarketsPage")).MarketsPage,
  "/markets/:symbol": async () =>
    (await import("@/features/markets/components/InstrumentPage")).InstrumentPage,
  "/markets/places": async () =>
    (await import("@/features/markets/components/PlacesRegistryPage")).PlacesRegistryPage,
  "/markets/places/:mic": async () =>
    (await import("@/features/markets/components/PlaceDetailPage")).PlaceDetailPage,
  "/trade": async () => (await import("@/features/trading/components/TradePage")).TradePage,
  "/portfolios": async () =>
    (await import("@/features/portfolios/components/PortfoliosPage")).PortfoliosPage,
  "/portfolios/:portfolioId": async () =>
    (await import("@/features/portfolios/components/PortfolioPage")).PortfolioPage,
  "/strategies": async () =>
    (await import("@/features/strategies/components/StrategiesPage")).StrategiesPage,
  "/ai-agent": async () => (await import("@/features/ai-agent/components/AiAgentPage")).AiAgentPage,
  "/my-analyses": async () =>
    (await import("@/features/my-analyses/components/MyAnalysesPage")).MyAnalysesPage,
  "/academy": async () => (await import("@/features/academy/components/AcademyPage")).AcademyPage,
  "/academy/lessons/:slug": async () =>
    (await import("@/features/academy/components/LessonPage")).LessonPage,
  "/academy/evaluations/:level": async () =>
    (await import("@/features/academy/components/EvaluationPage")).EvaluationPage,
  "/academy/progress": async () =>
    (await import("@/features/academy/components/ProgressPage")).ProgressPage,
  "/academy/scenarios": async () =>
    (await import("@/features/scenarios/components/ScenariosPage")).ScenariosPage,
  "/academy/scenarios/runs/:runId": async () =>
    (await import("@/features/scenarios/components/ScenarioRunPage")).ScenarioRunPage,
  "/academy/advanced-strategies": async () =>
    (await import("@/features/advanced-strategies/components/AdvancedStrategiesPage"))
      .AdvancedStrategiesPage,
  "/game-room": async () =>
    (await import("@/features/game-room/components/GameRoomPage")).GameRoomPage,
  "/game-room/placement": async () =>
    (await import("@/features/game-room/components/PlacementPage")).PlacementPage,
  "/game-room/runs/:gameRunId": async () =>
    (await import("@/features/game-room/components/GameRunPage")).GameRunPage,
  "/arena": async () => (await import("@/features/arena/components/ArenaPage")).ArenaPage,
  "/arena/competitions/:competitionId": async () =>
    (await import("@/features/arena/components/CompetitionPage")).CompetitionPage,
  "/transactions": async () =>
    (await import("@/features/transactions/components/TransactionsPage")).TransactionsPage,
  "/admin/supervision": async () =>
    (await import("@/features/admin/components/SupervisionPage")).SupervisionPage,
  "/admin/users": async () => (await import("@/features/admin/components/UsersPage")).UsersPage,
  "/admin/audit-log": async () =>
    (await import("@/features/admin/components/AuditLogPage")).AuditLogPage,
  "/admin/learning-content": async () =>
    (await import("@/features/admin/components/LearningContentPage")).LearningContentPage,
  "/admin/learning-content/new-lesson": async () =>
    (await import("@/features/admin/components/LessonEditorPage")).LessonEditorPage,
  "/admin/learning-content/lessons/:slug": async () =>
    (await import("@/features/admin/components/LessonEditorPage")).LessonEditorPage,
  "/admin/role-preview": async () =>
    (await import("@/features/admin/components/RolePreviewPage")).RolePreviewPage,
  "/academy/learners": async () =>
    (await import("@/features/academy/components/LearnersPage")).LearnersPage,
  "/academy/learners/:userId": async () =>
    (await import("@/features/academy/components/LearnerProgressPage")).LearnerProgressPage,
  "/stress-testing": async () =>
    (await import("@/features/stress-testing/components/StressTestingPage")).StressTestingPage,
  "/admin/ai-data": async () => (await import("@/features/admin/components/AiDataPage")).AiDataPage,
  "/admin/ai-models": async () =>
    (await import("@/features/admin/components/AiModelsPage")).AiModelsPage,
  "/actuarial": async () =>
    (await import("@/features/actuarial/components/ActuarialPage")).ActuarialPage,
  "/admin/players": async () =>
    (await import("@/features/admin/components/GamePlayersPage")).GamePlayersPage,
  "/admin/announcements": async () =>
    (await import("@/features/admin/components/AnnouncementsPage")).AnnouncementsPage,
  "/notifications": async () =>
    (await import("@/features/notifications/components/NotificationsPage")).NotificationsPage,
  "/admin/results": async () =>
    (await import("@/features/admin/components/ResultsPage")).ResultsPage,
  "/structuring": async () =>
    (await import("@/features/structuring/components/StructuringPage")).StructuringPage,
  "/stress-testing/results/:runId": async () =>
    (await import("@/features/stress-testing/components/StressResultsPage")).StressResultsPage,
  "/stress-testing/published": async () =>
    (await import("@/features/stress-testing/components/PublishedStressTestsPage"))
      .PublishedStressTestsPage,
  "/stress-testing/scenarios-and-thresholds": async () =>
    (await import("@/features/admin/components/StressScenariosPage")).StressScenariosPage,
  "/admin/market-scenarios": async () =>
    (await import("@/features/admin/components/MarketScenariosPage")).MarketScenariosPage,
  "/admin/market-data": async () =>
    (await import("@/features/admin/components/MarketDataPage")).MarketDataPage,
  "/admin/statistics": async () =>
    (await import("@/features/admin/components/StatisticsPage")).StatisticsPage,
  "/admin/simulation-settings": async () =>
    (await import("@/features/admin/components/SimulationSettingsPage")).SimulationSettingsPage,
  "/dali": async () => (await import("@/features/dali/components/DaliPage")).DaliPage,
  "/profile": async () => (await import("@/features/profile/components/ProfilePage")).ProfilePage,
};

/**
 * Adresses ouvertes à tous (ADR-029 D1) : l'écran complet pour un utilisateur connecté, une vue
 * publique pour un visiteur, chacune dans son cadre (`SessionAwareLayout`).
 */
const VISITOR_SCREENS: Record<string, ScreenLoader> = {
  "/markets": async () =>
    (await import("@/features/markets/components/PublicMarketsPage")).PublicMarketsPage,
  "/markets/:symbol": async () =>
    (await import("@/features/markets/components/PublicInstrumentPage")).PublicInstrumentPage,
  "/markets/places": async () =>
    (await import("@/features/markets/components/PublicPlacePages")).PublicPlacesRegistryPage,
  "/markets/places/:mic": async () =>
    (await import("@/features/markets/components/PublicPlacePages")).PublicPlaceDetailPage,
};

/** Pages publiques de contenu, chargées à la demande. */
const PUBLIC_PAGES: Record<string, ScreenLoader> = {
  "/discover": async () =>
    (await import("@/features/discover/components/DiscoverPage")).DiscoverPage,
  "/discover/trading-floor": async () =>
    (await import("@/features/home/components/TradingFloorPage")).TradingFloorPage,
  "/about": async () => (await import("@/features/about/components/AboutPage")).AboutPage,
  "/sources": async () => (await import("@/features/sources/components/SourcesPage")).SourcesPage,
  "/learn": async () => (await import("@/features/learn/components/LearnPage")).LearnPage,
  "/learn/lecon-exemple": async () =>
    (await import("@/features/learn/components/SampleLessonPage")).SampleLessonPage,
};

/** Les pages qui proposent la connexion avec un fournisseur (EXT-50). */
const SOCIAL_SIGN_IN_PAGES = ["/login", "/register"];

/** Écrans publics d'authentification (SEC-01). */
const AUTHENTICATION_ROUTES: Record<string, ScreenLoader> = {
  "/login": async () => (await import("@/features/auth/components/LoginPage")).LoginPage,
  "/register": async () => (await import("@/features/auth/components/RegisterPage")).RegisterPage,
  "/verify-email": async () =>
    (await import("@/features/auth/components/VerifyEmailPage")).VerifyEmailPage,
  "/forgot-password": async () =>
    (await import("@/features/auth/components/ForgotPasswordPage")).ForgotPasswordPage,
  "/reset-password": async () =>
    (await import("@/features/auth/components/ResetPasswordPage")).ResetPasswordPage,
  "/accept-invitation": async () =>
    (await import("@/features/auth/components/AcceptInvitationPage")).AcceptInvitationPage,
  "/auth/social": async () =>
    (await import("@/features/auth/components/SocialReturnPage")).SocialReturnPage,
  "/link-account": async () =>
    (await import("@/features/auth/components/LinkAccountPage")).LinkAccountPage,
  "/confirm-email-change": async () =>
    (await import("@/features/auth/components/ConfirmEmailChangePage")).ConfirmEmailChangePage,
};

/** Adresses des écrans construits : chacune n'est atteignable que si `navigation.ts` la déclare. */
export const BUILT_SCREEN_PATHS = Object.keys(BUILT_SCREENS);

/** Écran de l'application connectée, protégé par sa permission (masqué sans elle). */
function screenRoute(screen: Screen): RouteObject {
  const load = BUILT_SCREENS[screen.path];
  if (load === undefined) {
    return {
      path: screen.path,
      element: (
        <RequirePermission permission={screen.permission} title={screen.title}>
          <PlannedScreen screen={screen} />
        </RequirePermission>
      ),
    };
  }
  return {
    path: screen.path,
    lazy: async () => {
      const Component = await load();
      return {
        element: (
          <RequirePermission permission={screen.permission} title={screen.title}>
            <Component />
          </RequirePermission>
        ),
      };
    },
  };
}

/** Une adresse ouverte à tous : l'écran protégé par sa permission, ou sa vue publique. */
function sessionAwareRoute(screen: Screen, loadVisitor: ScreenLoader): RouteObject {
  const load = BUILT_SCREENS[screen.path];
  const SignedIn = load === undefined ? null : lazy(async () => ({ default: await load() }));
  const Visitor = lazy(async () => ({ default: await loadVisitor() }));
  return {
    path: screen.path,
    element: (
      <Suspense fallback={<PageLoading />}>
        <SessionAwareScreen
          signedIn={
            <RequirePermission permission={screen.permission} title={screen.title}>
              {SignedIn === null ? <PlannedScreen screen={screen} /> : <SignedIn />}
            </RequirePermission>
          }
          visitor={<Visitor />}
        />
      </Suspense>
    ),
  };
}

export const ROUTES: RouteObject[] = [
  {
    errorElement: <RouteErrorPage />,
    hydrateFallbackElement: <PageLoading />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          { index: true, element: <HomePage /> },
          {
            path: "/design",
            lazy: async () => ({
              Component: (await import("@/features/design-system/components/DesignSystemPage"))
                .DesignSystemPage,
            }),
          },
          ...Object.entries(PUBLIC_PAGES).map(([path, load]) => ({
            path,
            lazy: async () => ({ Component: await load() }),
          })),
          { path: "*", element: <NotFoundPage /> },
        ],
      },
      {
        // Connexion, inscription et liens reçus par e-mail : écran partagé, sans pied de page (EXT-67)
        element: <AuthLayout />,
        children: Object.entries(AUTHENTICATION_ROUTES).map(([path, load]) => ({
          path,
          // Connexion et inscription : les boutons des fournisseurs sont là dès l'affichage
          loader: SOCIAL_SIGN_IN_PAGES.includes(path) ? loadSocialProviders : undefined,
          lazy: async () => ({ Component: await load() }),
        })),
      },
      {
        element: <SessionAwareLayout />,
        children: Object.entries(VISITOR_SCREENS).flatMap(([path, loadVisitor]) => {
          const screen = ALL_SCREENS.find((candidate) => candidate.path === path);
          return screen === undefined ? [] : [sessionAwareRoute(screen, loadVisitor)];
        }),
      },
      {
        element: (
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        ),
        children: [
          ...ALL_SCREENS.filter((screen) => !(screen.path in VISITOR_SCREENS)).map(screenRoute),
          ...Object.entries(MOVED_SCREENS).map(([path, target]) => ({
            path,
            element: <Navigate to={target} replace />,
            // Une redirection, pas une page : ni objectif ni image (EXT-62, EXT-64)
            handle: { movedTo: target },
          })),
        ],
      },
    ],
  },
];

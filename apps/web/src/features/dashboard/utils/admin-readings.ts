import { formatPercent, formatPlainNumber } from "@/shared/i18n/format";
import type { StatisticsResponse, SupervisionResponse } from "@/shared/lib/api/generated/core-api";
import type { AdminDataSourceResponse } from "@/shared/lib/api/generated/market-engine";
import type { GlossaryCode } from "@/shared/lib/glossary";

export type ReadingTone = "good" | "warning" | "bad" | "neutral";

/** Un relevé de la plateforme : le chiffre, ce qu'il veut dire, l'écran où agir. */
export interface AdminReading {
  key: string;
  label: string;
  value: string;
  detail: string;
  tone: ReadingTone;
  code: GlossaryCode;
  action: { label: string; to: string };
}

/** Une source à revoir : son nom et son état, en mots. */
export interface SourceProblem {
  name: string;
  state: string;
}

const NOT_KNOWN = "—";
/** Au-delà de 1 % de réponses 5xx sur 5 minutes, un service demande qu'on regarde. */
const ERROR_RATIO_ALERT = 0.01;

/** Les sources à revoir : le direct (fil, fournisseurs) d'abord, puis les collectes en retard. */
export function sourceProblems(
  supervision: SupervisionResponse | null,
  sources: AdminDataSourceResponse[] | null,
): SourceProblem[] {
  const live = (supervision?.sources ?? [])
    .filter((source) => source.state !== "OK")
    .map((source) => ({
      name: source.name,
      state: source.state === "SILENT" ? "muette" : "dégradée",
    }));
  const collected = (sources ?? [])
    .filter((source) => source.state === "LATE" || source.state === "NEVER")
    .map((source) => ({
      name: source.name,
      state: source.state === "LATE" ? "en retard" : "jamais relevée",
    }));
  return [...live, ...collected];
}

function servicesReading(supervision: SupervisionResponse | null): AdminReading {
  const services = supervision?.metrics.services ?? [];
  const down = services.filter((service) => !service.isUp);
  return {
    key: "services",
    // Le gateway compris : la page Supervision montre les 4 services derrière lui (EXT-243, jury)
    label: "Services et gateway",
    value:
      services.length === 0 ? NOT_KNOWN : `${services.length - down.length}/${services.length}`,
    detail:
      services.length === 0
        ? "Mesures indisponibles pour le moment."
        : down.length === 0
          ? "Tous répondent."
          : `Ne répond pas : ${down.map((service) => service.job).join(", ")}.`,
    tone: services.length === 0 ? "neutral" : down.length === 0 ? "good" : "bad",
    code: "service-availability",
    action: { label: "Superviser", to: "/admin/supervision" },
  };
}

function sourcesReading(problems: SourceProblem[]): AdminReading {
  return {
    key: "sources",
    label: "Sources à revoir",
    value: formatPlainNumber(problems.length),
    detail: problems.length === 0 ? "Toutes sont à jour." : "En retard ou en panne.",
    tone: problems.length === 0 ? "good" : "warning",
    code: "data-source-state",
    action: { label: "Voir les sources", to: "/admin/market-data" },
  };
}

function clientsReading(statistics: StatisticsResponse | null): AdminReading {
  const active = statistics?.activeClients;
  return {
    key: "clients",
    label: "Clients actifs aujourd'hui",
    value: active === undefined ? NOT_KNOWN : formatPlainNumber(active.today),
    // Le filtre est dit : clients réels, sans la démonstration ni les comptes d'essai (EXT-242)
    detail:
      active === undefined
        ? ""
        : `${formatPlainNumber(active.last7Days)} sur 7 jours, clients réels seulement.`,
    tone: "neutral",
    code: "active-clients",
    action: { label: "Voir les statistiques", to: "/admin/statistics" },
  };
}

function ordersReading(statistics: StatisticsResponse | null): AdminReading {
  const today = statistics?.days.at(-1);
  return {
    key: "orders",
    label: "Ordres du jour",
    value: today === undefined ? NOT_KNOWN : formatPlainNumber(today.ordersPlaced),
    detail:
      today === undefined
        ? ""
        : `${formatPlainNumber(today.ordersFilled)} exécutés, ${formatPlainNumber(today.ordersRejected)} refusés.`,
    tone: "neutral",
    code: "daily-orders",
    action: { label: "Voir les statistiques", to: "/admin/statistics" },
  };
}

function errorsReading(supervision: SupervisionResponse | null): AdminReading {
  const ratios = (supervision?.metrics.services ?? [])
    .map((service) => ({ job: service.job, ratio: service.errorRatio }))
    .filter((item): item is { job: string; ratio: number } => item.ratio !== null);
  const worst = ratios.reduce<{ job: string; ratio: number } | null>(
    (highest, item) => (highest === null || item.ratio > highest.ratio ? item : highest),
    null,
  );
  return {
    key: "errors",
    label: "Erreurs",
    value: worst === null ? NOT_KNOWN : formatPercent(worst.ratio, 2).replace("+", ""),
    detail:
      worst === null
        ? "Mesures indisponibles pour le moment."
        : worst.ratio === 0
          ? "Aucune sur 5 minutes."
          : `Le plus touché : ${worst.job}, sur 5 minutes.`,
    tone: worst === null ? "neutral" : worst.ratio >= ERROR_RATIO_ALERT ? "bad" : "good",
    code: "error-ratio",
    action: { label: "Superviser", to: "/admin/supervision" },
  };
}

/** La plateforme en un coup d'œil, chaque relevé menant à son écran. */
export function adminReadings(
  supervision: SupervisionResponse | null,
  statistics: StatisticsResponse | null,
  problems: SourceProblem[],
): AdminReading[] {
  return [
    servicesReading(supervision),
    sourcesReading(problems),
    clientsReading(statistics),
    ordersReading(statistics),
    errorsReading(supervision),
  ];
}

import type { DashboardWidgetResponseCode } from "@/shared/lib/api/generated/core-api";

export type WidgetCode = DashboardWidgetResponseCode;

/**
 * Le titre de chaque widget est la question à laquelle il répond (docs/02 §5) ; le nom court du
 * serveur sert à la liste « Widget à ajouter » et aux réglages.
 */
export const WIDGET_QUESTIONS: Record<WidgetCode, string> = {
  MARKETS_PLANET: "Où les marchés sont-ils ouverts en ce moment ?",
  WATCHLIST: "Comment vont les instruments que je suis ?",
  MARKET_HEATMAP: "Qu'est-ce qui monte et qui baisse aujourd'hui ?",
  PORTFOLIO_SUMMARY: "Combien vaut mon portefeuille ?",
  PERFORMANCE: "Mon portefeuille fait-il mieux que son indice ?",
  ALLOCATION: "Où est placé mon argent ?",
  RISK_SUMMARY: "Quel risque est-ce que je prends ?",
  POSITIONS: "Que valent mes positions en ce moment ?",
  RISK_ALERTS: "Une limite de risque est-elle dépassée ?",
  POSITION_NEWS: "Que dit l'actualité de mes positions ?",
  RECENT_TRANSACTIONS: "Qu'ai-je fait dernièrement ?",
  NEWS: "Que se passe-t-il sur les marchés ?",
  MACRO_INDICATORS: "Que disent les chiffres de l'économie ?",
  ECONOMIC_CALENDAR: "Quelles publications arrivent ?",
  SERVICES_HEALTH: "La plateforme répond-elle ?",
};

/** Les widgets qui parlent d'un portefeuille : sans portefeuille, ils n'ont rien à montrer. */
export const PORTFOLIO_WIDGETS: WidgetCode[] = [
  "PORTFOLIO_SUMMARY",
  "PERFORMANCE",
  "ALLOCATION",
  "RISK_SUMMARY",
  "POSITIONS",
  "RISK_ALERTS",
  "POSITION_NEWS",
  "RECENT_TRANSACTIONS",
];

/**
 * Largeur de chaque widget sur grand écran : toute la ligne pour les cartes, courbes et tableaux,
 * une demi-ligne pour les listes courtes. L'ordre visuel reste celui de l'utilisateur : aucune
 * réorganisation automatique de la grille (ordre de lecture et de tabulation, NFR-02).
 */
export const WIDGET_WIDTHS: Record<WidgetCode, "full" | "half"> = {
  MARKETS_PLANET: "full",
  WATCHLIST: "half",
  MARKET_HEATMAP: "full",
  PORTFOLIO_SUMMARY: "full",
  PERFORMANCE: "full",
  ALLOCATION: "half",
  RISK_SUMMARY: "half",
  POSITIONS: "full",
  RISK_ALERTS: "half",
  POSITION_NEWS: "half",
  RECENT_TRANSACTIONS: "full",
  NEWS: "full",
  MACRO_INDICATORS: "full",
  ECONOMIC_CALENDAR: "half",
  SERVICES_HEALTH: "full",
};

/**
 * Largeur réelle de chaque widget, dans l'ordre de l'utilisateur (refonte 2) : deux demi-lignes
 * qui se suivent partagent une ligne ; une demi-ligne seule (avant une pleine, ou la dernière)
 * prend toute la ligne. Aucun trou dans la grille, aucune carte écrasée, sans réordonner.
 */
export function rowWidths(widgets: WidgetCode[]): ("full" | "half")[] {
  const widths: ("full" | "half")[] = [];
  let index = 0;
  while (index < widgets.length) {
    const current = widgets[index];
    const next = widgets[index + 1];
    if (
      current !== undefined &&
      next !== undefined &&
      WIDGET_WIDTHS[current] === "half" &&
      WIDGET_WIDTHS[next] === "half"
    ) {
      widths.push("half", "half");
      index += 2;
    } else {
      widths.push("full");
      index += 1;
    }
  }
  return widths;
}

/** Le widget déplacé de `from` à `to` (indices) ; la liste ne change pas si l'un sort des bornes. */
export function moveWidget(widgets: WidgetCode[], from: number, to: number): WidgetCode[] {
  if (from === to || from < 0 || to < 0 || from >= widgets.length || to >= widgets.length) {
    return widgets;
  }
  const next = [...widgets];
  const [moved] = next.splice(from, 1);
  if (moved !== undefined) {
    next.splice(to, 0, moved);
  }
  return next;
}

export function removeWidget(widgets: WidgetCode[], code: WidgetCode): WidgetCode[] {
  return widgets.filter((widget) => widget !== code);
}

/** Ajouté en fin de tableau de bord, une seule fois. */
export function addWidget(widgets: WidgetCode[], code: WidgetCode): WidgetCode[] {
  return widgets.includes(code) ? widgets : [...widgets, code];
}

/** Les widgets permis qui ne sont pas encore affichés. */
export function addableWidgets<Widget extends { code: WidgetCode }>(
  available: Widget[],
  shown: WidgetCode[],
): Widget[] {
  return available.filter((widget) => !shown.includes(widget.code));
}

import type { DashboardWidgetResponseCode } from "@/shared/lib/api/generated/core-api";

export type WidgetCode = DashboardWidgetResponseCode;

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

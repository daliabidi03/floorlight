import { AA_LARGE_TEXT_AND_UI, AA_NORMAL_TEXT, contrastRatio } from "@/shared/lib/color-contrast";
import { formatNumber } from "@/shared/i18n/format";

import { useResolvedTokens } from "../hooks/useResolvedTokens";

const COLOR_TOKENS = [
  { name: "--bg", usage: "fond de page", isText: false },
  { name: "--surface-1", usage: "cartes", isText: false },
  { name: "--surface-2", usage: "cartes imbriquées, survol", isText: false },
  { name: "--border", usage: "séparateurs", isText: false },
  { name: "--text", usage: "texte principal", isText: true },
  { name: "--text-muted", usage: "texte secondaire", isText: true },
  { name: "--accent", usage: "action principale, focus, élément actif", isText: false },
  { name: "--accent-text", usage: "accent utilisé pour du texte", isText: true },
  { name: "--gain", usage: "hausse, gain (icônes, graphiques)", isText: false },
  { name: "--gain-text", usage: "hausse, gain (texte)", isText: true },
  { name: "--loss", usage: "baisse, perte (icônes, graphiques)", isText: false },
  { name: "--loss-text", usage: "baisse, perte (texte)", isText: true },
  { name: "--warning", usage: "alerte, zone orange (icônes, graphiques)", isText: false },
  { name: "--warning-text", usage: "alerte, zone orange (texte)", isText: true },
  { name: "--info", usage: "information (icônes, graphiques)", isText: false },
  { name: "--info-text", usage: "information (texte)", isText: true },
  { name: "--gold", usage: "lumière du logo, détails précieux seulement", isText: false },
  { name: "--night-1", usage: "nuit du premier écran de l'accueil", isText: false },
  { name: "--night-indigo", usage: "bande de section indigo", isText: false },
  { name: "--night-petrol", usage: "bande de section pétrole", isText: false },
  { name: "--night-plum", usage: "bande de section prune", isText: false },
  { name: "--dawn", usage: "aube entre la nuit et le thème choisi", isText: false },
] as const;

const CHART_TOKENS = [
  "--chart-1",
  "--chart-2",
  "--chart-3",
  "--chart-4",
  "--chart-5",
  "--chart-6",
] as const;

const TOKEN_NAMES = [...COLOR_TOKENS.map((token) => token.name), ...CHART_TOKENS];

function isHexColor(value: string | undefined): value is string {
  return value !== undefined && /^#[0-9a-f]{6}$/i.test(value);
}

/** Couleurs du thème courant, avec leur contraste sur le fond (WCAG AA). */
export function ColorTokens() {
  const values = useResolvedTokens(TOKEN_NAMES);
  const background = values["--bg"];
  return (
    <div className="flex flex-col gap-8">
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {COLOR_TOKENS.map(({ name, usage, isText }) => {
          const value = values[name];
          const ratio =
            isHexColor(value) && isHexColor(background) ? contrastRatio(value, background) : null;
          const threshold = isText ? AA_NORMAL_TEXT : AA_LARGE_TEXT_AND_UI;
          return (
            <li
              key={name}
              className="flex items-center gap-3 rounded-card border border-border bg-surface-1 p-3"
            >
              <span
                aria-hidden="true"
                className="size-12 shrink-0 rounded-field border border-border"
                style={{ backgroundColor: `var(${name})` }}
              />
              <div className="min-w-0 text-sm">
                <p className="font-numeric text-text">{name}</p>
                <p className="text-text-muted">{usage}</p>
                <p className="font-numeric text-xs text-text-muted">
                  {value}
                  {ratio !== null && name !== "--bg" && (
                    <>
                      {" · "}
                      {formatNumber(ratio, 1)}:1{" "}
                      {ratio >= threshold ? "conforme AA" : "sous le seuil AA"}
                    </>
                  )}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      <div>
        <h3 className="text-base">Séries de graphiques (Okabe-Ito, 6 au maximum)</h3>
        <ul className="mt-3 flex flex-wrap gap-3">
          {CHART_TOKENS.map((name) => (
            <li key={name} className="flex items-center gap-2 text-xs">
              <span
                aria-hidden="true"
                className="size-6 rounded-field"
                style={{ backgroundColor: `var(${name})` }}
              />
              <span className="font-numeric text-text-muted">
                {name} {values[name]}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

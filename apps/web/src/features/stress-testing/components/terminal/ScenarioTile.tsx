import { Activity, Settings2 } from "lucide-react";
import { useState } from "react";

import type { ScenarioResponse, Severity } from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { SidePanel } from "@/shared/ui/SidePanel";
import { Tabs } from "@/shared/ui/Tabs";
import { TogglePill } from "@/shared/ui/TogglePill";

import { SEVERITY_LABELS } from "../../utils/analyses";
import { factorText, levelFactor } from "../../utils/terminal";
import { SCENARIO_SOURCES } from "../../utils/scenario-sources";
import { ScenarioEditor } from "../ScenarioEditor";

/** Les trois onglets du tiroir (EXT-215), dans l'ordre des trois origines d'un scénario (EXT-162). */
const DRAWER_TABS = [
  { value: "crises", label: "Crises rejouées" },
  { value: "published", label: "Scénarios publiés" },
  { value: "custom", label: "Personnalisé" },
] as const;

type DrawerTab = (typeof DRAWER_TABS)[number]["value"];

/** Les scénarios d'une origine, cochables, chacun avec sa description et ses années. */
function ScenarioChoices({
  scenarios,
  kinds,
  title,
  text,
  chosen,
  onToggle,
}: {
  scenarios: ScenarioResponse[];
  kinds: readonly string[];
  title: string;
  text: string;
  chosen: string[];
  onToggle: (code: string, isPressed: boolean) => void;
}) {
  const items = scenarios.filter((item) => kinds.includes(item.kind));
  if (items.length === 0) {
    return (
      <div className="flex flex-col gap-2 text-sm text-text-muted">
        <p>{text}</p>
        <p>Aucun scénario de ce type pour l'instant.</p>
      </div>
    );
  }
  return (
    // Un groupe par origine (EXT-162), nommé comme elle : « Crise rejouée », « Scénario publié »…
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="sr-only">{title}</legend>
      <p className="text-sm text-text-muted">{text}</p>
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li key={item.code} className="flex flex-col gap-1 border-t border-border pt-3">
            <div>
              <TogglePill
                label={item.name}
                isPressed={chosen.includes(item.code)}
                onChange={(isPressed) => {
                  onToggle(item.code, isPressed);
                }}
              />
            </div>
            <p className="text-sm text-text">{item.description}</p>
            <p className="font-numeric text-xs text-text-muted">
              {String(item.years[0] ?? "")}–{String(item.years.at(-1) ?? "")} · {item.horizon} ans
            </p>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

/**
 * « Scénario choisi » (EXT-215) : le scénario en grand, sa description en deux lignes, sa sévérité.
 * « Paramètres » ouvre un tiroir à trois onglets, un par origine : crises rejouées, scénarios
 * publiés, personnalisé (avec l'éditeur existant : variables liées, verrouillage, déduction).
 */
export function ScenarioTile({
  scenarios,
  chosenCodes,
  severity,
  onToggle,
}: {
  scenarios: ScenarioResponse[];
  chosenCodes: string[];
  severity: Severity;
  onToggle: (code: string, isPressed: boolean) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const chosen = scenarios.filter((item) => chosenCodes.includes(item.code));
  const factor = levelFactor(chosen, severity);
  const [first] = chosen;
  return (
    <Card
      headingLevel={2}
      title="Scénario choisi"
      icon={<Activity size={18} />}
      iconTone="ai"
      className="flex h-full flex-col"
      // « Paramètres » dans l'en-tête de la case : la bande garde sa hauteur (EXT-242, B.4)
      actions={
        <Button
          variant="secondary"
          size="sm"
          icon={<Settings2 size={14} aria-hidden="true" />}
          // Un bouton-icône, nommé par son texte masqué : dans la case étroite, le titre garde sa ligne
          onClick={() => {
            setIsOpen(true);
          }}
        >
          <span className="sr-only">Paramètres</span>
        </Button>
      }
    >
      {first === undefined ? (
        <p className="text-sm text-text-muted">Choisissez au moins un scénario.</p>
      ) : (
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-h3 font-semibold text-text">
              {chosen.length > 1 ? `${String(chosen.length)} scénarios combinés` : first.name}
            </p>
            <span className="rounded-full border border-warning/60 px-2 py-0.5 text-xs text-warning-text">
              {SEVERITY_LABELS[severity]}
              {factor === null ? "" : ` ${factorText(factor)}`}
            </span>
          </div>
          <p className="line-clamp-2 text-sm text-text-muted">
            {chosen.length > 1
              ? `${chosen.map((item) => item.name).join(", ")} : leurs chocs s'additionnent.`
              : first.description}
          </p>
        </div>
      )}
      <SidePanel open={isOpen} onOpenChange={setIsOpen} title="Paramètres du scénario">
        <Tabs<DrawerTab>
          label="Origines des scénarios"
          items={DRAWER_TABS.map((tab, index) => {
            const source = SCENARIO_SOURCES[index];
            const kinds: readonly string[] = source?.kinds ?? [];
            return {
              value: tab.value,
              label: tab.label,
              content: (
                <div className="flex flex-col gap-6">
                  <ScenarioChoices
                    scenarios={scenarios}
                    kinds={kinds}
                    title={source?.title ?? tab.label}
                    text={source?.text ?? ""}
                    chosen={chosenCodes}
                    onToggle={onToggle}
                  />
                  {tab.value === "custom" && <ScenarioEditor scenarios={scenarios} />}
                </div>
              ),
            };
          })}
        />
      </SidePanel>
    </Card>
  );
}

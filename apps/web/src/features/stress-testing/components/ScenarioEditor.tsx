import { useState } from "react";

import type { ScenarioResponse } from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Notice } from "@/shared/ui/Notice";
import { RangeField } from "@/shared/ui/RangeField";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import { useScenarioChanges, useShockBounds } from "../hooks/useScenarios";
import { pathsOf, shockText, type ShockPaths, toScenarioRequest } from "../utils/scenario-editor";

const SLIDER_STEP = 0.5;
const MIN_NAME_LENGTH = 3;
const HORIZONS = [
  { value: "1", label: "1 an" },
  { value: "2", label: "2 ans" },
  { value: "3", label: "3 ans" },
];

/** Composer un scénario, année par année, seul ou en repartant d'un modèle (ST-SCN-01). */
export function ScenarioEditor({ scenarios }: { scenarios: ScenarioResponse[] }) {
  const { bounds } = useShockBounds();
  const changes = useScenarioChanges();
  const [name, setName] = useState("");
  const [modelCode, setModelCode] = useState("");
  const [horizon, setHorizon] = useState("3");
  const [paths, setPaths] = useState<ShockPaths>({});
  const years = Array.from({ length: Number(horizon) }, (_, year) => year);
  const request = toScenarioRequest(name.trim(), "", Number(horizon), paths);
  const canSave = name.trim().length >= MIN_NAME_LENGTH && request.shocks.length > 0;
  return (
    <Card title="Composer un scénario">
      <form
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          changes.save(request);
        }}
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SelectField
            label="Repartir d'un modèle"
            value={modelCode}
            onChange={(event) => {
              const code = event.target.value;
              setModelCode(code);
              setPaths(pathsOf(scenarios.find((item) => item.code === code)));
            }}
            options={[
              { value: "", label: "Partir de zéro" },
              ...scenarios.map((item) => ({ value: item.code, label: item.name })),
            ]}
          />
          <TextField
            label="Nom du scénario"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        </div>
        <SegmentedControl
          label="Horizon"
          value={horizon}
          options={HORIZONS}
          onChange={setHorizon}
        />
        <div className="flex flex-col gap-6">
          {bounds?.map((bound) => (
            <fieldset key={bound.variable} className="flex flex-col gap-2">
              <legend className="text-sm font-medium text-text">{bound.label}</legend>
              <div className="grid grid-cols-1 gap-x-6 gap-y-3 md:grid-cols-3">
                {years.map((year) => {
                  const value = paths[bound.variable]?.[year] ?? 0;
                  return (
                    <RangeField
                      key={year}
                      label={`Année ${String(year + 1)}`}
                      value={value}
                      min={bound.minimum}
                      max={bound.maximum}
                      step={SLIDER_STEP}
                      valueText={shockText(value, bound.unit)}
                      onChange={(next) => {
                        const path = [...(paths[bound.variable] ?? [0, 0, 0])];
                        path[year] = next;
                        setPaths({ ...paths, [bound.variable]: path });
                      }}
                    />
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
        <div>
          <Button type="submit" disabled={!canSave || changes.isSaving}>
            {changes.isSaving ? "Enregistrement…" : "Enregistrer le scénario"}
          </Button>
        </div>
        {changes.saveProblem !== null && (
          <Notice tone="error" title="Scénario refusé">
            {changes.saveProblem.detail}
          </Notice>
        )}
        {changes.isSaved && <Notice tone="success" title="Scénario enregistré" />}
      </form>
    </Card>
  );
}

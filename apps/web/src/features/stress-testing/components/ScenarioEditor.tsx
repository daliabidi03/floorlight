import { useState } from "react";

import type { ScenarioResponse } from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Notice } from "@/shared/ui/Notice";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import { useScenarioChanges, useShockBounds } from "../hooks/useScenarios";
import {
  horizonOptions,
  MIN_NAME_LENGTH,
  pathsOf,
  type ShockPaths,
  toScenarioRequest,
} from "../utils/scenario-editor";
import { ShockPathFields } from "./ShockPathFields";

/** Composer un scénario, année par année, seul ou en repartant d'un modèle (ST-SCN-01). */
export function ScenarioEditor({ scenarios }: { scenarios: ScenarioResponse[] }) {
  const changes = useScenarioChanges();
  const [name, setName] = useState("");
  const [modelCode, setModelCode] = useState("");
  const [horizon, setHorizon] = useState("3");
  const { bounds } = useShockBounds();
  const [paths, setPaths] = useState<ShockPaths>({});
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
          options={horizonOptions(bounds?.[0]?.years)}
          onChange={setHorizon}
        />
        <ShockPathFields horizon={Number(horizon)} paths={paths} onChange={setPaths} />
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

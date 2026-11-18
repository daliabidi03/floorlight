import { useState } from "react";

import type { ScenarioResponse, ShockVariable } from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Notice } from "@/shared/ui/Notice";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import { useScenarioChanges, useShockBounds } from "../hooks/useScenarios";
import { useLinkedShocks, useVariableLinks } from "../hooks/useVariableLinks";
import {
  authorPaths,
  deducibleVariables,
  horizonOptions,
  lockedOf,
  MIN_NAME_LENGTH,
  pathsOf,
  type ShockPaths,
  toScenarioRequest,
} from "../utils/scenario-editor";
import { ShockPathFields } from "./ShockPathFields";

/**
 * Composer un scénario, année par année, seul ou en repartant d'un modèle (ST-SCN-01). Les
 * variables liées suivent les chocs de l'auteur, sauf celles qu'il verrouille (EXT-167).
 */
export function ScenarioEditor({ scenarios }: { scenarios: ScenarioResponse[] }) {
  const changes = useScenarioChanges();
  const [name, setName] = useState("");
  const [modelCode, setModelCode] = useState("");
  const [horizon, setHorizon] = useState("3");
  const { bounds } = useShockBounds();
  const [paths, setPaths] = useState<ShockPaths>({});
  const { links } = useVariableLinks();
  const deducible = deducibleVariables(links);
  const [locked, setLocked] = useState<ShockVariable[]>([]);
  const [deduced, setDeduced] = useState<ShockVariable[]>([]);
  const linked = useLinkedShocks(
    Number(horizon),
    authorPaths(paths, deducible, locked),
    locked,
    links !== null,
    (next, variables) => {
      setPaths(next);
      setDeduced(variables);
    },
  );
  const request = toScenarioRequest(name.trim(), "", Number(horizon), paths);
  const canSave =
    name.trim().length >= MIN_NAME_LENGTH && request.shocks.length > 0 && !linked.isDeriving;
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
              const model = scenarios.find((item) => item.code === code);
              setPaths(pathsOf(model));
              setLocked(lockedOf(model, deducible));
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
        <ShockPathFields
          horizon={Number(horizon)}
          paths={paths}
          onChange={setPaths}
          linking={{
            deducible,
            locked,
            deduced,
            onLockChange: (variable, isLocked) => {
              setLocked((current) =>
                isLocked
                  ? [...current.filter((item) => item !== variable), variable]
                  : current.filter((item) => item !== variable),
              );
            },
          }}
        />
        {linked.problem !== null && (
          <Notice tone="error" title="Variables liées non déduites">
            {linked.problem.detail}
          </Notice>
        )}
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

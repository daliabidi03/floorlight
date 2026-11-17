import { useState } from "react";

import type { StressRunResponse } from "@/shared/lib/api/generated/risk-lab";
import { formatNumber } from "@/shared/i18n/format";
import { SelectField } from "@/shared/ui/SelectField";

import { shockValue } from "../utils/analyses";

/** Le plus petit étalement de l'axe, en points : une banque peu touchée garde des barres lisibles. */
const MIN_SCALE_POINTS = 0.1;

function points(value: number): string {
  return `${new Intl.NumberFormat("fr-FR", {
    signDisplay: "exceptZero",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)} pt`;
}

/**
 * L'analyse de sensibilité en tornade (EXT-139, F-ST-21) : un choc type par variable, ajouté au
 * scénario ; à gauche ce qu'il coûte en points de solvabilité, à droite ce que le choc inverse
 * rend. La variable la plus longue pèse le plus. Chaque barre porte sa valeur : jamais la couleur
 * seule.
 */
export function TornadoChart({ run }: { run: StressRunResponse }) {
  const [bankCode, setBankCode] = useState(run.tornadoes[0]?.bankCode ?? "");
  const tornado = run.tornadoes.find((item) => item.bankCode === bankCode) ?? run.tornadoes[0];
  if (tornado === undefined) {
    return null;
  }
  const scale = Math.max(
    MIN_SCALE_POINTS,
    ...tornado.bars.flatMap((bar) => [Math.abs(bar.adverseChange), bar.favourableChange]),
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm text-text-muted">Solvabilité au plus bas, pour un choc type.</p>
        {run.tornadoes.length > 1 && (
          <SelectField
            label="Banque"
            value={tornado.bankCode}
            onChange={(event) => {
              setBankCode(event.target.value);
            }}
            options={run.banks.map((bank) => ({ value: bank.bankCode, label: bank.bankName }))}
          />
        )}
      </div>
      <figure className="flex flex-col gap-2">
        <figcaption className="sr-only">
          Sensibilité de la solvabilité de{" "}
          {run.banks.find((b) => b.bankCode === bankCode)?.bankName}
        </figcaption>
        <ul className="flex flex-col gap-2">
          {tornado.bars.map((bar) => (
            <li
              key={bar.variable}
              className="grid grid-cols-[minmax(7rem,10rem)_1fr_1fr] items-center gap-2 text-sm"
              title={`${bar.label} : ${points(bar.adverseChange)} pour ${shockValue(bar.variable, bar.standardShock)}`}
            >
              <span className="flex flex-col">
                <span className="text-text">{bar.label}</span>
                <span className="text-xs text-text-muted">
                  {shockValue(bar.variable, bar.standardShock)}
                </span>
              </span>
              <span className="flex items-center justify-end gap-2">
                <span className="font-numeric text-xs text-loss-text">
                  {points(bar.adverseChange)}
                </span>
                <span
                  aria-hidden="true"
                  className="h-3 rounded-l-[4px] bg-loss"
                  style={{ width: `${String((Math.abs(bar.adverseChange) / scale) * 70)}%` }}
                />
              </span>
              <span className="flex items-center gap-2 border-l border-border pl-0">
                <span
                  aria-hidden="true"
                  className="h-3 rounded-r-[4px] bg-gain"
                  style={{ width: `${String((Math.max(bar.favourableChange, 0) / scale) * 70)}%` }}
                />
                <span className="font-numeric text-xs text-text-muted">
                  {points(bar.favourableChange)}
                </span>
              </span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-text-muted">
          Gauche : choc défavorable. Droite : choc inverse ; une hausse des marchés ou des garanties
          ne rapporte rien, par prudence. Échelle : {formatNumber(scale, 2)} point.
        </p>
      </figure>
    </div>
  );
}

import { useState } from "react";

import type { StressRunResponse } from "@/shared/lib/api/generated/risk-lab";
import { formatNumber } from "@/shared/i18n/format";
import { CardHint } from "@/shared/ui/CardHint";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useSupervisoryResults } from "../hooks/usePublications";
import { peerSentence } from "../utils/analyses";

const AUTHORITY_TITLES: Record<string, string> = {
  EBA: "EBA 2025, scénario adverse",
  FED: "Réserve fédérale 2026, sévèrement adverse",
  BOE: "Banque d'Angleterre 2025",
};
const EXPLANATION =
  "La baisse de solvabilité de la banque, au plus bas du scénario, placée parmi les baisses de CET1 " +
  "publiées banque par banque par l'EBA (64 banques) et la Réserve fédérale (32 banques). Deux " +
  "limites : le ratio de la BCT (fonds propres totaux) n'est pas le CET1, et chaque superviseur a " +
  "son propre scénario. C'est un repère d'ordre de grandeur, pas un classement.";

/**
 * La comparaison aux pairs (EXT-141, F-ST-23) : une bande par superviseur, un point par banque
 * publiée, et la banque du test en or. La phrase dit la position ; le point ne fait que la montrer.
 */
export function PeersPanel({ run }: { run: StressRunResponse }) {
  const { supervisory } = useSupervisoryResults();
  const [bankCode, setBankCode] = useState(run.peers[0]?.bankCode ?? "");
  const peers = run.peers.find((item) => item.bankCode === bankCode) ?? run.peers[0];
  if (peers === undefined) {
    return null;
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="flex items-center text-sm text-text-muted">
          Baisse au plus bas : {formatNumber(peers.depletion, 1)} pt.
          <CardHint title="Comparaison aux pairs" text={EXPLANATION} />
        </p>
        {run.peers.length > 1 && (
          <SelectField
            label="Banque"
            value={peers.bankCode}
            onChange={(event) => {
              setBankCode(event.target.value);
            }}
            options={run.banks.map((bank) => ({ value: bank.bankCode, label: bank.bankName }))}
          />
        )}
      </div>
      {peers.positions.map((position) => {
        const published = (supervisory?.results ?? []).filter(
          (item) => item.authority === position.authority,
        );
        const highest = Math.max(peers.depletion, ...published.map((item) => item.depletion), 1);
        return (
          <section key={position.authority} className="flex flex-col gap-2">
            <h4 className="text-sm font-medium text-text">
              {AUTHORITY_TITLES[position.authority] ?? position.authority}
            </h4>
            <p className="text-sm text-text">{peerSentence(position, peers.depletion)}</p>
            {supervisory === null ? (
              <Skeleton className="h-7 w-full" />
            ) : (
              <div
                role="img"
                aria-label={`${String(position.banks)} banques publiées ; la banque du test en or`}
                className="relative h-7 w-full"
              >
                <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-px bg-border" />
                {published.map((item) => (
                  <span
                    key={item.identifier}
                    title={`${item.bankName} : ${formatNumber(item.depletion, 1)} pt`}
                    className="absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-text-muted"
                    style={{ left: `${String((item.depletion / highest) * 100)}%` }}
                  />
                ))}
                <span
                  title={`Banque du test : ${formatNumber(peers.depletion, 1)} pt`}
                  className="absolute top-0 h-7 w-1 -translate-x-1/2 rounded-full bg-accent"
                  style={{ left: `${String((peers.depletion / highest) * 100)}%` }}
                />
              </div>
            )}
            <p className="grid w-full grid-cols-2 text-xs text-text-muted">
              <span>0 pt</span>
              <span className="text-right">{formatNumber(highest, 1)} pt de baisse</span>
            </p>
          </section>
        );
      })}
    </div>
  );
}

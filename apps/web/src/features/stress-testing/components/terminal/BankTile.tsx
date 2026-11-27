import { ArrowLeftRight, ExternalLink, Landmark } from "lucide-react";
import { useState } from "react";

import { formatRate } from "@/shared/i18n/format";
import type { BankSummaryResponse } from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { SidePanel } from "@/shared/ui/SidePanel";
import { SourceTag, type SourceKind } from "@/shared/ui/SourceTag";

import { MAX_BANKS } from "../../hooks/useStressLaunch";
import { bankStatus, millionsIn } from "../../utils/bank-format";
import { solvencyOf } from "../../utils/bank-search";
import { BankSearchPanel } from "../BankSearchPanel";

const RATE_DIGITS = 1;
/** Le ratio de solvabilité de départ, en un mot (EXT-182) : publié, calculé sur du publié, ou estimé. */
const SOLVENCY_KINDS: Record<string, SourceKind> = {
  REPORTED: "published",
  COMPUTED: "computed",
  ESTIMATED: "estimated",
};

/**
 * « Banque sélectionnée » (EXT-214) : la première banque choisie en grand, son total de bilan, sa
 * solvabilité de départ avec sa nature (publiée, calculée, estimée) et sa source ; « +n » pour les
 * autres. « Changer » ouvre la recherche des banques (EXT-181) dans un tiroir.
 */
export function BankTile({
  banks,
  chosen,
  recent,
  onChange,
  onReload,
}: {
  banks: BankSummaryResponse[];
  chosen: string[];
  recent: string[];
  onChange: (values: string[]) => void;
  onReload: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const first = banks.find((bank) => bank.code === chosen[0]);
  const others = chosen.length - 1;
  const solvency = first === undefined ? null : solvencyOf(first);
  return (
    // Une case de la bande de configuration (EXT-242, B.4) : le nom en 15 px sur deux lignes au
    // plus, le bilan et la solvabilité sur une ligne, « Changer » dans l'en-tête de la case
    <Card
      headingLevel={2}
      title="Banque sélectionnée"
      icon={<Landmark size={18} />}
      className="flex h-full flex-col"
      actions={
        <Button
          variant="secondary"
          size="sm"
          icon={<ArrowLeftRight size={14} aria-hidden="true" />}
          // Un bouton-icône, nommé par son texte masqué : dans la case étroite, le titre garde sa ligne
          onClick={() => {
            setIsOpen(true);
          }}
        >
          <span className="sr-only">Changer</span>
        </Button>
      }
    >
      {first === undefined ? (
        <p className="text-sm text-text-muted">
          {banks.length === 0
            ? "Aucune banque disponible pour l'instant : le panel arrive avec la plateforme."
            : "Aucune banque choisie."}
        </p>
      ) : (
        <div className="flex flex-col gap-1.5">
          <div className="flex min-w-0 flex-wrap items-baseline gap-2">
            <p className="line-clamp-2 min-w-0 text-h3 font-semibold text-text [overflow-wrap:anywhere]">
              {first.name}
            </p>
            {others > 0 && (
              <span className="rounded-full border border-border px-2 py-0.5 font-numeric text-xs text-text">
                +{String(others)}
                <span className="sr-only">
                  {" "}
                  autre{others > 1 ? "s" : ""} banque{others > 1 ? "s" : ""}
                </span>
              </span>
            )}
          </div>
          <dl className="flex flex-wrap gap-x-4 gap-y-0.5 text-sm">
            <div className="flex gap-1.5">
              <dt className="text-text-muted">Total bilan</dt>
              <dd className="font-numeric text-text">
                {millionsIn(first.totalAssets, first.currency)}
              </dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="text-text-muted">Solvabilité</dt>
              <dd className="font-numeric text-text">
                {solvency === null ? "—" : formatRate(solvency, RATE_DIGITS)}
              </dd>
            </div>
          </dl>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-text-muted">{bankStatus(first)}</span>
            <SourceTag kind={SOLVENCY_KINDS[first.solvencyOrigin ?? "REPORTED"] ?? "published"} />
            {first.sourceUrl !== undefined && first.sourceUrl !== "" && (
              <a
                href={first.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-accent-text underline underline-offset-4"
              >
                Source
                <span className="sr-only"> de {first.name} (nouvel onglet)</span>
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      )}
      <SidePanel open={isOpen} onOpenChange={setIsOpen} title="Banques à tester">
        {/* min-w-0 : un fieldset garde sinon la largeur de son tableau, plus large qu'un téléphone */}
        <fieldset className="flex min-w-0 flex-col gap-2">
          <legend className="sr-only">Banques à tester</legend>
          {banks.length === 0 ? (
            <div className="flex flex-wrap items-center gap-3 text-sm text-text-muted">
              <p>Aucune banque disponible pour l'instant : le panel arrive avec la plateforme.</p>
              <Button variant="secondary" size="sm" onClick={onReload}>
                Réessayer
              </Button>
            </div>
          ) : (
            <BankSearchPanel
              banks={banks}
              values={chosen}
              onChange={onChange}
              maxBanks={MAX_BANKS}
              recent={recent}
            />
          )}
        </fieldset>
      </SidePanel>
    </Card>
  );
}

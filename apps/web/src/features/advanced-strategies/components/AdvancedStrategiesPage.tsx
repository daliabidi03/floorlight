import { GraduationCap } from "lucide-react";
import { useSearchParams } from "react-router";

import { lessonPath } from "@/shared/lib/academy-links";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Notice } from "@/shared/ui/Notice";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Tabs } from "@/shared/ui/Tabs";
import { TermLabel } from "@/shared/ui/TermLabel";

import { HedgeLab } from "./HedgeLab";
import { OptionLab } from "./OptionLab";
import { PAIRS_TAB, PairsLab } from "./PairsLab";

/** L'onglet ouvert vit dans l'adresse (`?onglet=couverture`) : un lien y mène directement. */
const TAB_PARAMETER = "onglet";
const TABS = [
  { value: "options", label: "Options", lesson: "strategies-d-options" },
  { value: "couverture", label: "Couverture", lesson: "couverture-et-paires" },
  { value: PAIRS_TAB, label: "Trading de paires", lesson: "couverture-et-paires" },
] as const;

/**
 * Stratégies avancées de l'Académie (FOR-04, ADR-024) : des laboratoires sur de vrais instruments
 * du catalogue : stratégies d'options au prix de Black-Scholes, couverture d'une position par un
 * autre instrument, backtest de trading de paires.
 */
export function AdvancedStrategiesPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((candidate) => candidate.value === params.get(TAB_PARAMETER)) ?? TABS[0];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Stratégies avancées"
        description={
          <>
            Composez une stratégie d&apos;options au prix de{" "}
            <TermLabel label="Black-Scholes" code="black-scholes" />, couvrez une position par un
            autre instrument, ou testez une paire, sur de vrais instruments du catalogue.
          </>
        }
        actions={
          <ButtonLink
            to={lessonPath(tab.lesson)}
            variant="secondary"
            icon={<GraduationCap size={16} aria-hidden="true" />}
          >
            Revoir la leçon
          </ButtonLink>
        }
      />
      <Notice tone="info" title="Simulation éducative — pas un conseil en investissement">
        Ces laboratoires calculent sans passer d&apos;ordre : aucun argent virtuel n&apos;est
        engagé.
      </Notice>
      <Tabs
        label="Laboratoires"
        value={tab.value}
        onValueChange={(value) => {
          // Changer d'onglet oublie le job et le résultat suivis par un autre onglet
          setParams({ [TAB_PARAMETER]: value }, { replace: true });
        }}
        items={[
          { value: "options", label: "Options", content: <OptionLab /> },
          { value: "couverture", label: "Couverture", content: <HedgeLab /> },
          { value: PAIRS_TAB, label: "Trading de paires", content: <PairsLab /> },
        ]}
      />
    </div>
  );
}

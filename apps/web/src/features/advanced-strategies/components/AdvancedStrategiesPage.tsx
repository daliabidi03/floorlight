import { GraduationCap } from "lucide-react";

import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Notice } from "@/shared/ui/Notice";
import { PageHeader } from "@/shared/ui/PageHeader";
import { TermLabel } from "@/shared/ui/TermLabel";

import { OptionLab } from "./OptionLab";

/**
 * Stratégies avancées de l'Académie (FOR-04, ADR-024) : un laboratoire pour manipuler des
 * stratégies d'options sur une vraie action du catalogue, au prix de Black-Scholes.
 */
export function AdvancedStrategiesPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Stratégies avancées"
        description={
          <>
            Composez une stratégie d&apos;options sur une action du catalogue et voyez ce
            qu&apos;elle coûte au prix de <TermLabel label="Black-Scholes" code="black-scholes" />,
            ce qu&apos;elle peut gagner ou perdre, et comment la couvrir.
          </>
        }
        actions={
          <ButtonLink
            to="/academy/lessons/strategies-d-options"
            variant="secondary"
            icon={<GraduationCap size={16} aria-hidden="true" />}
          >
            Revoir la leçon
          </ButtonLink>
        }
      />
      <Notice tone="info" title="Simulation éducative — pas un conseil en investissement">
        Les options ne se négocient pas dans le simulateur : ce laboratoire calcule des prix de
        modèle, sans ordre ni argent virtuel engagé.
      </Notice>
      <OptionLab />
    </div>
  );
}

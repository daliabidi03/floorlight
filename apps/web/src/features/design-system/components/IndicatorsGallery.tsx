import { formatMoney } from "@/shared/i18n/format";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { KpiCard } from "@/shared/ui/KpiCard";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

/**
 * Indicateurs : cartes KPI (hausse, baisse, stable), badges de données, bulle « C'est quoi ? »
 * (définitions lues dans le glossaire central).
 */
export function IndicatorsGallery() {
  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-text-muted">
        Valeurs d'exemple, fictives, pour illustrer les composants.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Dernier cours"
          value={formatMoney("91.16", "USD")}
          change={0.024}
          period="depuis la clôture"
          badge={<DataBadge kind="simulated" />}
          glossaryCode="last-price"
        />
        <KpiCard
          label="Rendement du dividende"
          value="2,91 %"
          change={-0.031}
          period="sur un an"
          glossaryCode="dividend-yield"
        />
        <KpiCard
          label="Liquidités"
          value={formatMoney("25000", "TND")}
          change={0}
          period="aujourd'hui"
        />
        <KpiCard label="PER" value="23,0" glossaryCode="price-earnings" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <DataBadge kind="simulated" />
        <DataBadge kind="synthetic" />
        <DataBadge kind="replay" />
        <DataBadge kind="real-delayed" />
        <DataBadge kind="historical" />
        <DataBadge kind="computed" />
        <DataBadge kind="official" />
        <DataBadge kind="reported" />
        <DataBadge kind="editorial" />
        <span className="flex items-center gap-1 text-sm">
          Volatilité
          <InfoBubble code="volatility" label="Volatilité" context="Ici : une valeur d'exemple." />
        </span>
      </div>
      <Card
        title="Évolution de la valeur"
        description="Exemple de carte de graphique (le graphique arrive en Phase 3)"
      >
        <div aria-hidden="true" className="h-24 rounded-field bg-surface-2" />
        <TakeawayLine>
          votre portefeuille a gagné 2,4 % ce mois-ci, surtout grâce aux actions.
        </TakeawayLine>
      </Card>
    </div>
  );
}

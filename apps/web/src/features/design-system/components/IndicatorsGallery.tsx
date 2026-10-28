import { formatMoney } from "@/shared/i18n/format";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { KpiCard } from "@/shared/ui/KpiCard";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

/** Indicateurs : cartes KPI (hausse, baisse, stable), badges de données, bulle « C'est quoi ? ». */
export function IndicatorsGallery() {
  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-text-muted">
        Valeurs d'exemple, fictives, pour illustrer les composants.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Valeur du portefeuille"
          value={formatMoney("102450.75", "USD")}
          change={0.024}
          period="sur 1 mois"
          badge={<DataBadge kind="simulated" />}
          info={{
            term: "Valeur du portefeuille",
            definition: "Liquidités plus valeur de marché de toutes les positions ouvertes.",
            example: "10 000 USD de liquidités + 5 actions à 200 USD = 11 000 USD.",
          }}
        />
        <KpiCard
          label="P&L latent"
          value={formatMoney("-1230.4", "EUR")}
          change={-0.031}
          period="depuis l'achat"
        />
        <KpiCard
          label="Liquidités"
          value={formatMoney("25000", "TND")}
          change={0}
          period="aujourd'hui"
        />
        <KpiCard
          label="VaR 95 % à 1 jour"
          value={formatMoney("1840", "USD")}
          info={{
            term: "VaR 95 % à 1 jour",
            definition:
              "Perte qui ne devrait être dépassée qu'un jour sur vingt, si le marché se comporte comme par le passé.",
            example:
              "Une VaR de 1 840 USD : 95 jours sur 100, la perte du jour reste sous 1 840 USD.",
          }}
        />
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
          Sharpe
          <InfoBubble
            term="Ratio de Sharpe"
            definition="Rendement obtenu en plus du taux sans risque, pour chaque unité de volatilité supportée."
            example="Rendement 8 %, taux sans risque 3 %, volatilité 10 % : Sharpe = (8 − 3) / 10 = 0,5."
          />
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

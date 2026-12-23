import { formatNumber } from "@/shared/i18n/format";
import { Card } from "@/shared/ui/Card";
import { LineChart } from "@/shared/ui/charts/LineChart";
import { DataBadge } from "@/shared/ui/DataBadge";

import { simulatedDemo } from "../utils/simulated-demo";

/** Ce que montre une fiche, sur une courbe simulée : le vrai cours reste réservé aux inscrits. */
export function SimulatedDemoCard({ symbol, name }: { symbol: string; name: string }) {
  const values = simulatedDemo(symbol);
  return (
    <Card title="Aperçu avec un cours simulé" actions={<DataBadge kind="simulated" />}>
      <p className="mb-4 text-sm text-text-muted">
        Une courbe d'exemple en base 100, sans lien avec le vrai cours de {name}.
      </p>
      <LineChart
        label={`Exemple simulé pour ${name}, base 100`}
        dates={values.map((_, index) => String(index + 1))}
        series={[{ key: "demo", label: "Cours simulé", values }]}
        formatValue={(value) => formatNumber(value, 1)}
        formatAxisValue={(value) => formatNumber(value, 0)}
        formatAxisDate={(session) => `Séance ${session}`}
        formatDate={(session) => `Séance ${session}`}
        height={220}
      />
    </Card>
  );
}

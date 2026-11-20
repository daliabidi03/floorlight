import { Bot } from "lucide-react";
import { Link } from "react-router";

import { useMarketSignals } from "@/features/predictions/hooks/useMarketSignals";
import { formatDate, formatDateTime, formatNumber } from "@/shared/i18n/format";
import { Card } from "@/shared/ui/Card";
import { Skeleton } from "@/shared/ui/Skeleton";
import { StatusPill } from "@/shared/ui/StatusPill";

/**
 * Le signal IA du Poste de commande (EXT-202) : le régime de marché que le service IA lit sur
 * l'instrument le plus lourd du portefeuille, depuis quand, et ses séances inhabituelles. Le modèle
 * ne donne pas d'indice de confiance : la case n'en affiche pas. Une aide à la décision, jamais un
 * ordre, dit derrière ⓘ (EXT-211) ; l'avertissement « Simulation éducative » reste visible (§ 10) ;
 * service indisponible : la case le dit.
 */
export function AiSignalCard({ symbol }: { symbol: string | null }) {
  const { signals, problem, isLoading } = useMarketSignals(symbol ?? "", {
    isEnabled: symbol !== null,
  });
  return (
    <Card
      title="Signal IA"
      description="Aide à la décision, pas un ordre : le régime de marché que le service IA lit sur l'instrument le plus lourd de votre portefeuille, depuis quand, et ses séances inhabituelles."
    >
      {symbol === null ? (
        <p className="text-sm text-text-muted">Aucun instrument à lire : ouvrez une position.</p>
      ) : problem !== null ? (
        <StatusPill tone="neutral">Service IA indisponible</StatusPill>
      ) : isLoading || signals === null ? (
        <Skeleton className="h-24 w-full" />
      ) : (
        <div className="flex flex-col gap-3">
          <p className="flex items-center gap-2 text-sm text-text-muted">
            <Bot size={16} aria-hidden="true" />
            <Link to={`/markets/${symbol}`} className="font-numeric text-text underline">
              {symbol}
            </Link>
          </p>
          {signals.regime === null ? (
            <p className="text-sm text-text-muted">Historique trop court pour un régime.</p>
          ) : (
            <dl className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <dt className="text-xs text-text-muted">Régime</dt>
                <dd className="text-lg text-text">{signals.regime.label}</dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">Depuis</dt>
                <dd className="font-numeric text-sm text-text">
                  {formatDate(signals.regime.since)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">Séances inhabituelles</dt>
                <dd className="font-numeric text-sm text-text">
                  {formatNumber(signals.anomalies.length, 0)}
                </dd>
              </div>
            </dl>
          )}
          <p className="text-xs text-text-faint">
            Calculé le {formatDateTime(signals.computedAt)} · {signals.disclaimer}
          </p>
        </div>
      )}
    </Card>
  );
}

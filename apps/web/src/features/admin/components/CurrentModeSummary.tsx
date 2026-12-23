import { DataModeBadge } from "@/features/markets/components/DataModeBadge";
import { useMarketFeedStatus } from "@/features/markets/hooks/useMarketFeedStatus";
import { MODE_LABELS } from "@/features/markets/utils/labels";
import { interruptionExplanation } from "@/features/markets/utils/real-delayed";
import { type EngineSettingsResponse, MarketMode } from "@/shared/lib/api/generated/market-engine";
import { formatClock, formatDateTime, formatDayIn, formatTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";

/** Ce que chaque mode fait des prix, source par source : le résumé court est dans le formulaire. */
const MODE_DETAILS: Record<MarketMode, string> = {
  SIMULATED: "Modèles GBM, Merton et Vasicek, au rythme des séances.",
  HISTORICAL_REPLAY: "Ouverture, extrêmes et clôture réels, rejoués depuis une date choisie.",
  REAL_DELAYED:
    "Yahoo Finance et BCT ; obligations calculées sur les courbes officielles ; BTA et TUNINDEX simulés. Une source muette repasse au Simulé.",
};

/**
 * Le mode actif, visible par tous, et la santé de chaque fournisseur en Réel différé (ADM-06) :
 * lu en direct sur l'état publié par le fil des prix.
 */
export function CurrentModeSummary({ settings }: { settings: EngineSettingsResponse }) {
  const { status } = useMarketFeedStatus();
  const timezone = usePreferencesStore((state) => state.timezone);
  const interruption = interruptionExplanation(status?.realDelayed, timezone);
  return (
    <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 xl:grid-cols-1">
      <div>
        <dt className="text-text-muted">Mode actif, visible par tous</dt>
        <dd className="mt-1">
          {status === null ? MODE_LABELS[settings.mode] : <DataModeBadge status={status} />}
        </dd>
      </div>
      <div>
        <dt className="text-text-muted">D'où viennent les prix</dt>
        <dd className="mt-1 text-text">
          <ul aria-label="D'où viennent les prix" className="flex flex-col gap-2">
            {Object.values(MarketMode).map((mode) => (
              <li key={mode}>
                <span className="font-medium">{MODE_LABELS[mode]} : </span>
                {MODE_DETAILS[mode]}
              </li>
            ))}
          </ul>
        </dd>
      </div>
      <div>
        <dt className="text-text-muted">Dernière modification</dt>
        <dd className="mt-1 font-numeric text-text">
          {formatDateTime(settings.updatedAt, timezone)}
        </dd>
      </div>
      {status?.realDelayed != null && (
        <div className="sm:col-span-2 xl:col-span-1">
          <dt className="text-text-muted">Fournisseurs des cotations réelles</dt>
          <dd className="mt-1 text-text">
            <ul aria-label="Fournisseurs des cotations réelles" className="flex flex-col gap-1">
              {status.realDelayed.providers.map((provider) => (
                <li key={provider.provider}>
                  {provider.name}
                  {provider.lastSuccessAt === null
                    ? " : aucune réponse pour l'instant"
                    : ` : dernière réponse le ${formatDayIn(provider.lastSuccessAt, timezone)} à ${formatClock(provider.lastSuccessAt, timezone)}`}
                  {provider.fallbackReason !== null && (
                    <span className="text-warning-text">
                      {" "}
                      ; fil interrompu, ses instruments gardent leur dernier vrai cours
                      {provider.retryAt !== null &&
                        `, prochain essai à ${formatTime(new Date(provider.retryAt), timezone)}`}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            {interruption !== null && <p className="mt-1 text-warning-text">{interruption}</p>}
          </dd>
        </div>
      )}
    </dl>
  );
}

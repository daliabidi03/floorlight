import { formatRate } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";

/** Au-delà de 80 % de la perte autorisée, la jauge prévient. */
const WARNING_SHARE = 0.8;

/**
 * La contrainte du niveau, pendant la partie (EXT-40) : la perte depuis le plus haut des séances
 * jouées, comparée à la perte maximale annoncée au départ.
 */
export function DrawdownMeter({ drawdown, allowed }: { drawdown: number; allowed: number }) {
  const share = allowed === 0 ? 1 : Math.min(drawdown / allowed, 1);
  const isBroken = drawdown > allowed;
  const isClose = !isBroken && share >= WARNING_SHARE;
  const text = `${formatRate(drawdown, 1)} sur ${formatRate(allowed, 0)} autorisés`;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm text-text-muted">Perte depuis le plus haut</p>
        <p
          className={classNames(
            "font-numeric text-sm",
            isBroken ? "text-loss-text" : isClose ? "text-warning-text" : "text-text",
          )}
        >
          {text}
        </p>
      </div>
      <div
        role="meter"
        aria-label="Perte depuis le plus haut"
        aria-valuemin={0}
        aria-valuemax={allowed}
        aria-valuenow={Math.min(drawdown, allowed)}
        aria-valuetext={text}
        className="h-2 overflow-hidden rounded-full bg-surface-2"
      >
        <div
          className={classNames(
            "h-full rounded-full",
            isBroken ? "bg-loss" : isClose ? "bg-warning" : "bg-gain",
          )}
          style={{ width: `${String(share * 100)}%` }}
        />
      </div>
      {isBroken && (
        <p className="text-sm text-loss-text">
          La contrainte est dépassée : ce niveau ne peut plus être réussi dans cette partie.
        </p>
      )}
    </div>
  );
}

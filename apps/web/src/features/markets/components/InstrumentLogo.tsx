import { useState } from "react";

import { classNames } from "@/shared/lib/class-names";
import { Monogram } from "@/shared/ui/Monogram";

import { useLogoTurn } from "../hooks/useLogoTurn";
import { measureLogoScale } from "../utils/logo-fit";
import { LOGO_SIZES, type LogoSize } from "../utils/logo-sizes";
import { monogramOf } from "../utils/monogram";

/**
 * La petite image d'un instrument (EXT-65) : logo de la société, drapeau ou matière première,
 * servie par Floorlight (jamais par Wikimedia depuis le navigateur), agrandie selon sa forme ;
 * sans image, une pastille à initiales, jamais un vide. Décorative : le nom est écrit à côté.
 * Taille réservée, rien ne bouge.
 */
export function InstrumentLogo({
  logoUrl,
  name,
  symbol,
  size: sizeName = "inline",
  className,
  isPaced = false,
}: {
  logoUrl: string | null | undefined;
  name: string;
  symbol: string;
  size?: LogoSize;
  className?: string;
  /**
   * Une liste de centaines de lignes (catalogue, EXT-226) : le logo attend son tour (`logo-pacer`),
   * un rond vide de même taille le précède ; rien ne bouge à son arrivée.
   */
  isPaced?: boolean;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const isTurn = useLogoTurn(isPaced ? logoUrl : null);
  const size = LOGO_SIZES[sizeName];
  if (logoUrl == null || logoUrl === failedUrl) {
    return <Monogram symbol={symbol} letters={monogramOf(name, symbol)} size={size} />;
  }
  if (!isTurn) {
    return (
      <span
        aria-hidden="true"
        style={{ width: size, height: size }}
        className="inline-flex shrink-0 rounded-full border border-border bg-surface-2"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={classNames(
        // Un carré arrondi : un logo en largeur y garde toute sa largeur, qu'un rond coupait
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded border border-border bg-white",
        className,
      )}
    >
      <img
        src={logoUrl}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        onError={() => {
          setFailedUrl(logoUrl);
        }}
        onLoad={(event) => {
          setScale(measureLogoScale(logoUrl, event.currentTarget));
        }}
        style={scale === 1 ? undefined : { transform: `scale(${String(scale)})` }}
        className="size-full object-contain"
      />
    </span>
  );
}

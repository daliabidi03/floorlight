import { useState } from "react";

import { classNames } from "@/shared/lib/class-names";

import { monogramOf } from "../utils/monogram";

/**
 * La petite image d'un instrument (EXT-65) : logo de la société, drapeau ou matière première,
 * servie par Floorlight (jamais par Wikimedia depuis le navigateur), en carré qui remplit le rond ; sans image, un monogramme,
 * jamais un vide. Décorative : le nom est écrit à côté. Taille réservée, rien ne bouge.
 */
export function InstrumentLogo({
  logoUrl,
  name,
  symbol,
  size = 24,
  className,
}: {
  logoUrl: string | null | undefined;
  name: string;
  symbol: string;
  size?: number;
  className?: string;
}) {
  const [hasFailed, setHasFailed] = useState(false);
  const box = classNames(
    "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border",
    className,
  );
  if (logoUrl == null || hasFailed) {
    return (
      <span
        aria-hidden="true"
        style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
        className={classNames(box, "bg-surface-2 font-medium text-text-muted")}
      >
        {monogramOf(name, symbol)}
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={classNames(box, "bg-white")}
    >
      <img
        src={logoUrl}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        onError={() => {
          setHasFailed(true);
        }}
        className="size-full object-cover"
      />
    </span>
  );
}

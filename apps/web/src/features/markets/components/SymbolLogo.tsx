import { useInstrumentCatalogue } from "../hooks/useInstrumentCatalogue";
import type { LogoSize } from "../utils/logo-sizes";
import { InstrumentLogo } from "./InstrumentLogo";

/**
 * L'image d'un instrument connu par son seul symbole (position, bandeau, ordre) : son adresse
 * vient du catalogue déjà gardé par l'écran, sans nouvel appel.
 */
export function SymbolLogo({
  symbol,
  name,
  size,
}: {
  symbol: string;
  name?: string;
  size?: LogoSize;
}) {
  const { instruments } = useInstrumentCatalogue();
  const instrument = instruments.find((item) => item.symbol === symbol);
  return (
    <InstrumentLogo
      logoUrl={instrument?.logoUrl}
      name={name ?? instrument?.name ?? symbol}
      symbol={symbol}
      {...(size === undefined ? {} : { size })}
    />
  );
}

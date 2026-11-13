import { classNames } from "@/shared/lib/class-names";

/**
 * Un grand chiffre aux décimales atténuées (EXT-89) : « 100 649 » en clair, « ,29 USD » en retrait.
 * Le texte reste entier pour le lecteur d'écran ; seule la couleur change.
 */
export function MutedDecimals({ text, className }: { text: string; className?: string }) {
  const comma = text.lastIndexOf(",");
  if (comma === -1) {
    return <span className={className}>{text}</span>;
  }
  return (
    <span className={classNames("whitespace-nowrap", className)}>
      {text.slice(0, comma)}
      <span className="text-text-muted">{text.slice(comma)}</span>
    </span>
  );
}

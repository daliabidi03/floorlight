import { formatAmount, type ReferenceCurrency } from "@/shared/i18n/currencies";
import { classNames } from "@/shared/lib/class-names";

/** Montant signé et coloré, avec son signe écrit : la couleur n'est jamais le seul signal. */
export function SignedAmount({
  amount,
  currency,
}: {
  amount: string;
  currency: ReferenceCurrency;
}) {
  const value = Number(amount);
  return (
    <span
      className={classNames(
        "whitespace-nowrap font-numeric",
        value > 0 && "text-gain-text",
        value < 0 && "text-loss-text",
      )}
    >
      {value > 0 ? "+" : ""}
      {formatAmount(amount, currency)}
    </span>
  );
}

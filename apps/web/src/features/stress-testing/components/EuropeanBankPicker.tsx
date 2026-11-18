import { useState } from "react";

import { Button } from "@/shared/ui/Button";
import { ErrorState } from "@/shared/ui/ErrorState";
import { MultiCombobox } from "@/shared/ui/MultiCombobox";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useInternationalBanks } from "../hooks/useInternationalBanks";
import { countryName } from "../utils/supervisory-comparison";

function Picker({
  values,
  onChange,
  room,
}: {
  values: string[];
  onChange: (values: string[]) => void;
  room: number;
}) {
  const { banks, problem, retry } = useInternationalBanks(true);
  if (problem !== null) {
    return <ErrorState message={problem.detail} onRetry={retry} />;
  }
  if (banks === null) {
    return <Skeleton className="h-10 w-full" />;
  }
  return (
    <MultiCombobox
      label="Banques européennes"
      placeholder="BNP, Santander, Deutsche…"
      hint={`Bilans de fin 2024 publiés par l'EBA, en euros. Encore ${String(room)} possible${room > 1 ? "s" : ""}.`}
      options={banks.map((bank) => ({
        value: bank.code,
        label: bank.name,
        detail: countryName(bank.country),
      }))}
      values={values}
      onChange={(next) => {
        onChange(next.slice(0, values.length + room));
      }}
    />
  );
}

/**
 * Ajouter au test des banques du stress test européen (EXT-172) : la liste n'est lue qu'à
 * l'ouverture, pour ne rien charger de plus avec la page.
 */
export function EuropeanBankPicker({
  values,
  onChange,
  room,
}: {
  values: string[];
  onChange: (values: string[]) => void;
  /** Combien de banques peuvent encore s'ajouter au test. */
  room: number;
}) {
  const [isOpen, setIsOpen] = useState(values.length > 0);
  if (!isOpen) {
    return (
      <div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setIsOpen(true);
          }}
        >
          Ajouter une banque européenne
        </Button>
      </div>
    );
  }
  return <Picker values={values} onChange={onChange} room={room} />;
}

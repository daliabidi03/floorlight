import { type ReferenceCurrency, usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";
import { SelectField } from "@/shared/ui/SelectField";

const CURRENCIES: { value: ReferenceCurrency; label: string }[] = [
  { value: "USD", label: "Dollar américain (USD)" },
  { value: "EUR", label: "Euro (EUR)" },
  { value: "TND", label: "Dinar tunisien (TND)" },
];

/** Fuseaux proposés : tous ceux du navigateur, ou une liste courte s'il ne sait pas les donner. */
function timezones(current: string): string[] {
  const all =
    typeof Intl.supportedValuesOf === "function"
      ? Intl.supportedValuesOf("timeZone")
      : ["Africa/Tunis", "Europe/Paris", "Europe/London", "America/New_York", "Asia/Tokyo", "UTC"];
  return all.includes(current) ? all : [current, ...all];
}

/**
 * Préférences (CLAUDE.md §3) : devise dans laquelle les montants sont ramenés, fuseau des dates.
 * Appliquées immédiatement et enregistrées dans le profil, elles suivent l'utilisateur sur ses
 * autres appareils. Le thème se change par le bouton soleil / lune de la barre du haut.
 */
export function PreferencesCard() {
  const preferences = usePreferencesStore();
  return (
    <Card
      title="Préférences"
      description="Appliquées tout de suite et enregistrées dans votre profil, sur tous vos appareils. Le thème sombre ou clair se change avec le bouton soleil / lune, en haut de la page."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SelectField
          label="Devise de référence"
          glossaryCode="reference-currency"
          value={preferences.referenceCurrency}
          onChange={(event) => {
            preferences.setReferenceCurrency(event.target.value as ReferenceCurrency);
          }}
          options={CURRENCIES}
        />
        <SelectField
          label="Fuseau horaire des dates affichées"
          value={preferences.timezone}
          onChange={(event) => {
            preferences.setTimezone(event.target.value);
          }}
          options={timezones(preferences.timezone).map((zone) => ({ value: zone, label: zone }))}
        />
      </div>
    </Card>
  );
}

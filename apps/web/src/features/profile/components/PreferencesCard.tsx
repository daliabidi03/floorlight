import { currencyOptionLabel, REFERENCE_CURRENCIES } from "@/shared/i18n/currencies";
import { type ReferenceCurrency, usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";
import { SelectField } from "@/shared/ui/SelectField";

import { timezoneOptions } from "../utils/timezone-options";

const CURRENCIES = REFERENCE_CURRENCIES.map((currency) => ({
  value: currency,
  label: currencyOptionLabel(currency),
}));

/**
 * Préférences (CLAUDE.md §3) : devise dans laquelle les montants sont ramenés, fuseau des dates.
 * Appliquées immédiatement et enregistrées dans le profil, elles suivent l'utilisateur sur ses
 * autres appareils. Le thème se change par le bouton soleil / lune de la barre du haut.
 */
export function PreferencesCard() {
  const preferences = usePreferencesStore();
  return (
    <Card
      title="Devise et fuseau"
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
          label="Fuseau horaire"
          value={preferences.timezone}
          onChange={(event) => {
            preferences.setTimezone(event.target.value);
          }}
          options={timezoneOptions(preferences.timezone)}
        />
      </div>
    </Card>
  );
}

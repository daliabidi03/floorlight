import {
  type InterfaceMode,
  type Palette,
  type ReferenceCurrency,
  type Theme,
  usePreferencesStore,
} from "@/shared/lib/preferences-store";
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
 * Préférences (NFR-04, EXT-08) : appliquées immédiatement et enregistrées dans le profil, elles
 * suivent l'utilisateur sur ses autres appareils.
 */
export function PreferencesCard() {
  const preferences = usePreferencesStore();
  return (
    <Card
      title="Préférences"
      description="Appliquées tout de suite et enregistrées dans votre profil, sur tous vos appareils."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SelectField
          label="Thème"
          value={preferences.theme}
          onChange={(event) => {
            preferences.setTheme(event.target.value as Theme);
          }}
          options={[
            { value: "dark", label: "Sombre" },
            { value: "light", label: "Clair" },
          ]}
        />
        <SelectField
          label="Couleurs gain / perte"
          value={preferences.palette}
          onChange={(event) => {
            preferences.setPalette(event.target.value as Palette);
          }}
          options={[
            { value: "standard", label: "Standard (vert / rouge)" },
            { value: "colorblind", label: "Daltonien (bleu / orange)" },
          ]}
        />
        <SelectField
          label="Mode"
          value={preferences.interfaceMode}
          onChange={(event) => {
            preferences.setInterfaceMode(event.target.value as InterfaceMode);
          }}
          options={[
            { value: "discovery", label: "Découverte (guidé, vocabulaire expliqué)" },
            { value: "pro", label: "Pro (dense, rapide)" },
          ]}
        />
        <SelectField
          label="Devise de référence"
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

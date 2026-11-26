import { formatTimeZoneName } from "@/shared/i18n/format";

/** Liste courte si le navigateur ne sait pas donner tous ses fuseaux. */
const FALLBACK_ZONES = [
  "Africa/Tunis",
  "Europe/Paris",
  "Europe/London",
  "America/New_York",
  "Asia/Tokyo",
  "UTC",
];

function browserZones(): string[] {
  return typeof Intl.supportedValuesOf === "function"
    ? Intl.supportedValuesOf("timeZone")
    : FALLBACK_ZONES;
}

/** « America/Argentina/Buenos_Aires » → « Buenos Aires » : la ville qui nomme le fuseau. */
function cityOf(zone: string): string {
  return (zone.split("/").at(-1) ?? zone).replaceAll("_", " ");
}

/**
 * Les fuseaux du profil, dits en clair : « UTC+1, heure normale d’Europe centrale (Tunis) », jamais
 * l'identifiant technique « Africa/Tunis » (EXT-241, V-19). Le fuseau choisi reste proposé même si le
 * navigateur ne le connaît pas.
 */
export function timezoneOptions(
  current: string,
  zones: string[] = browserZones(),
): { value: string; label: string }[] {
  const all = zones.includes(current) ? zones : [current, ...zones];
  return all.map((zone) => {
    const name = formatTimeZoneName(zone);
    return { value: zone, label: zone === "UTC" ? name : `${name} (${cityOf(zone)})` };
  });
}

/**
 * Saisie d'une date au format français, « jj/mm/aaaa » (et « hh:mm » pour une heure), quelle que
 * soit la langue du navigateur (EXT-243, A.2 n° 10, ADR-110). La valeur échangée reste celle d'un
 * champ de date du navigateur : « aaaa-mm-jj », ou « aaaa-mm-jjThh:mm » avec l'heure.
 */

const DATE_DIGITS = 8;
const DATE_TIME_DIGITS = 12;

/** Le texte tapé, ramené à ses chiffres et remis en forme : « 2611202 » → « 26/11/202 ». */
export function maskDateText(typed: string, hasTime: boolean): string {
  const digits = typed.replace(/\D/g, "").slice(0, hasTime ? DATE_TIME_DIGITS : DATE_DIGITS);
  const parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)];
  let text = parts.filter((part) => part !== "").join("/");
  if (hasTime && digits.length > DATE_DIGITS) {
    const time = [digits.slice(8, 10), digits.slice(10, 12)].filter((part) => part !== "");
    text += ` ${time.join(":")}`;
  }
  return text;
}

/** « aaaa-mm-jj[Thh:mm] » → « jj/mm/aaaa[ hh:mm] » ; une valeur vide ou illisible donne « ». */
export function formatDateValue(value: string, hasTime: boolean): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(value);
  if (match === null) {
    return "";
  }
  const [, year, month, day, hours, minutes] = match;
  const date = `${day ?? ""}/${month ?? ""}/${year ?? ""}`;
  return hasTime ? `${date} ${hours ?? "00"}:${minutes ?? "00"}` : date;
}

function isRealDay(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/**
 * Le texte complet et juste en valeur « aaaa-mm-jj[Thh:mm] » ; null s'il est incomplet ou s'il
 * n'existe pas (31/02, 24:00).
 */
export function parseDateText(text: string, hasTime: boolean): string | null {
  const pattern = hasTime
    ? /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})$/
    : /^(\d{2})\/(\d{2})\/(\d{4})$/;
  const match = pattern.exec(text.trim());
  if (match === null) {
    return null;
  }
  const [, day = "", month = "", year = "", hours = "00", minutes = "00"] = match;
  if (!isRealDay(Number(year), Number(month), Number(day))) {
    return null;
  }
  if (Number(hours) > 23 || Number(minutes) > 59) {
    return null;
  }
  const date = `${year}-${month}-${day}`;
  return hasTime ? `${date}T${hours}:${minutes}` : date;
}

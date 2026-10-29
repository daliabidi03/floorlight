/**
 * Position du soleil, pour la frontière du jour et de la nuit de « La planète des marchés »
 * (EXT-11). Formules de la NOAA (« General Solar Position Calculations », d'après Spencer, 1971) :
 * précision de l'ordre d'un dixième de degré, largement assez pour une carte du monde.
 * Ce n'est pas un chiffre affiché : seulement l'ombre de la nuit sur la carte.
 */

const DEGREES_PER_RADIAN = 180 / Math.PI;
const MINUTES_PER_DEGREE = 4;
const DAYS_PER_YEAR = 365;

/** Point de la Terre où le soleil est au zénith (latitude, longitude en degrés décimaux). */
export interface SubsolarPoint {
  latitude: number;
  longitude: number;
}

function dayOfYear(moment: Date): number {
  const start = Date.UTC(moment.getUTCFullYear(), 0, 1);
  return Math.floor((moment.getTime() - start) / 86_400_000) + 1;
}

/** Année fractionnaire γ, en radians. */
function fractionalYear(moment: Date): number {
  const hours = moment.getUTCHours() + moment.getUTCMinutes() / 60 + moment.getUTCSeconds() / 3600;
  return ((2 * Math.PI) / DAYS_PER_YEAR) * (dayOfYear(moment) - 1 + (hours - 12) / 24);
}

/** Équation du temps, en minutes : avance (+) ou retard (−) du soleil sur l'heure moyenne. */
export function equationOfTime(moment: Date): number {
  const gamma = fractionalYear(moment);
  return (
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma))
  );
}

/** Déclinaison du soleil, en degrés : latitude où il est au zénith à midi. */
export function solarDeclination(moment: Date): number {
  const gamma = fractionalYear(moment);
  return (
    (0.006918 -
      0.399912 * Math.cos(gamma) +
      0.070257 * Math.sin(gamma) -
      0.006758 * Math.cos(2 * gamma) +
      0.000907 * Math.sin(2 * gamma) -
      0.002697 * Math.cos(3 * gamma) +
      0.00148 * Math.sin(3 * gamma)) *
    DEGREES_PER_RADIAN
  );
}

/** Longitude ramenée entre −180 et +180 degrés. */
export function normalizeLongitude(longitude: number): number {
  return ((((longitude + 180) % 360) + 360) % 360) - 180;
}

/** Point subsolaire : là où il est midi solaire au moment donné. */
export function subsolarPoint(moment: Date): SubsolarPoint {
  const minutesOfDay =
    moment.getUTCHours() * 60 + moment.getUTCMinutes() + moment.getUTCSeconds() / 60;
  const solarNoonOffset = minutesOfDay - 12 * 60 + equationOfTime(moment);
  return {
    latitude: solarDeclination(moment),
    longitude: normalizeLongitude(-solarNoonOffset / MINUTES_PER_DEGREE),
  };
}

/** Centre de la nuit : le point opposé au point subsolaire ; la nuit est le disque de 90° autour. */
export function nightCenter(moment: Date): SubsolarPoint {
  const sun = subsolarPoint(moment);
  return { latitude: -sun.latitude, longitude: normalizeLongitude(sun.longitude + 180) };
}

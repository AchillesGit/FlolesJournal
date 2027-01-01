export type OccasionKind = 'geburtstag' | 'hundegeburtstag' | 'jahrestag';
/** Yearly personal date. Stored in the database because this repository is public. */
export interface Occasion { kind: OccasionKind; month: number; day: number }
export type DogLook = OccasionKind | 'silvester' | 'valentin' | 'karneval' | 'ostern'
  | 'sommer' | 'oktoberfest' | 'halloween' | 'weihnachten';

/** Personal looks stay for the day itself and the three days after it. */
const EXTRA_DAYS = 3;

// Calendar days as whole numbers, independent of time zone and daylight saving.
const dayNumber = (year: number, month: number, day: number) => Date.UTC(year, month - 1, day) / 86_400_000;

/** Easter Sunday in the Gregorian calendar (Meeus/Jones/Butcher). */
function easter(year: number) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return dayNumber(year, Math.floor(n / 31), (n % 31) + 1);
}

/** First Saturday after 15 September, for 16 days but at least until 3 October. */
function oktoberfest(year: number): [number, number] {
  const earliest = dayNumber(year, 9, 16);
  const weekday = new Date(earliest * 86_400_000).getUTCDay();
  const start = earliest + (6 - weekday);
  return [start, Math.max(start + 15, dayNumber(year, 10, 3))];
}

/** Look for the given local date, or null for the normal icon. Earlier matches win. */
export function dogLook(date: Date, occasions: Occasion[] = []): DogLook | null {
  const year = date.getFullYear();
  const today = dayNumber(year, date.getMonth() + 1, date.getDate());
  const within = (from: number, to: number) => today >= from && today <= to;
  const personal = occasions.find(({ month, day }) =>
    // Last year's date matters when the extra days reach into January.
    [year - 1, year].some(y => within(dayNumber(y, month, day), dayNumber(y, month, day) + EXTRA_DAYS)));
  if (personal) return personal.kind;

  const on = (month: number, day: number) => dayNumber(year, month, day);
  const easterSunday = easter(year);
  if (today >= on(12, 30) || today <= on(1, 2)) return 'silvester';
  if (within(on(2, 12), on(2, 14))) return 'valentin';
  if (within(easterSunday - 52, easterSunday - 47)) return 'karneval';
  if (within(easterSunday - 7, easterSunday + 1)) return 'ostern';
  if (within(on(7, 15), on(8, 15))) return 'sommer';
  if (within(...oktoberfest(year))) return 'oktoberfest';
  if (within(on(10, 25), on(10, 31))) return 'halloween';
  if (within(on(12, 1), on(12, 27))) return 'weihnachten';
  return null;
}

export function DogIcon({ size, occasions }: { size: number; occasions?: Occasion[] }) {
  const look = dogLook(new Date(), occasions);
  return <img src={import.meta.env.BASE_URL + (look ? `dog/${look}.webp` : 'dog-icon.png')} alt="" width={size} height={size} />;
}

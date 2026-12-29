/** The calendar date on this device, as "2026-01-31". `toISOString` gives the UTC date, which in India is a day behind until 05:30. */
export function localDate(date: Date = new Date()): string {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/** The calendar month on this device, as "2026-01". */
export function localMonth(date: Date = new Date()): string {
  return localDate(date).slice(0, 7);
}

/** The date a number of days from now. */
export function daysFromNow(days: number, now: Date = new Date()): string {
  return localDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, 12));
}

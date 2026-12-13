/** Formats for money, dates, times and counts (spec 2.2). */
import { differenceInCalendarDays, format, isValid, parseISO } from 'date-fns';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** Money always shows its currency: $48,000. */
export function money(value: number) {
  return dollars.format(Math.round(value));
}

/** Shortened amounts for chart axes and tight spaces: $950, $120K, $1.2M. */
export function compactMoney(value: number) {
  const n = Math.round(value);
  if (Math.abs(n) >= 1_000_000) return `$${+(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `$${Math.round(n / 1_000)}K`;
  return `$${n}`;
}

export function count(value: number) {
  return whole.format(value);
}

export function percent(value: number) {
  return `${Math.round(value)}%`;
}

/** Reads a plain date ("2026-12-11") as a local date, or a full time as given. */
export function toDate(value: string | Date) {
  return value instanceof Date ? value : parseISO(value);
}

/** Dec 11, 2026 */
export function longDate(value: string | Date) {
  const d = toDate(value);
  return isValid(d) ? format(d, 'MMM d, yyyy') : '';
}

/** Dec 11 */
export function shortDate(value: string | Date) {
  const d = toDate(value);
  return isValid(d) ? format(d, 'MMM d') : '';
}

/** A month as the API writes it, "2026-12", as "Dec", or in full as "December". */
export function monthName(month: string, full = false) {
  return format(parseISO(`${month}-01`), full ? 'MMMM' : 'MMM');
}

/** Friday, December 11, 2026 */
export function fullDate(value: string | Date) {
  return format(toDate(value), 'EEEE, MMMM d, yyyy');
}

/** "2 hours ago", "Yesterday" or "Monday" within the last week, the full date after that. */
export function relativeTime(value: string | Date, now: Date = new Date()) {
  const when = toDate(value);
  const minutes = Math.floor((now.getTime() - when.getTime()) / 60_000);
  const days = differenceInCalendarDays(now, when);
  if (days <= 0) {
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return minutes === 1 ? '1 minute ago' : `${minutes} minutes ago`;
    const hours = Math.floor(minutes / 60);
    return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  }
  if (days === 1) return 'Yesterday';
  if (days < 7) return format(when, 'EEEE');
  return longDate(when);
}

export function daysLate(days: number) {
  return days === 1 ? '1 day late' : `${count(days)} days late`;
}

/** "1–50 of 3,214" */
export function pageRange(page: number, pageSize: number, total: number) {
  if (total === 0) return '0 of 0';
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  return `${count(first)}–${count(last)} of ${count(total)}`;
}

/** "3 contacts", "1 contact" */
export function plural(n: number, one: string, many = `${one}s`) {
  return `${count(n)} ${n === 1 ? one : many}`;
}

/** Today's date as the API writes it, in the computer's own time zone. */
export function todayIso(now: Date = new Date()) {
  return format(now, 'yyyy-MM-dd');
}

/** A time as a datetime-local field's value, in local time: 2026-12-11T14:30. */
export function dateTimeInput(value: string | Date) {
  return format(toDate(value), "yyyy-MM-dd'T'HH:mm");
}

/** A date and time in full, for a tooltip: Dec 11, 2026, 2:30 PM. */
export function dateTime(value: string | Date) {
  return format(toDate(value), 'MMM d, yyyy, h:mm a');
}

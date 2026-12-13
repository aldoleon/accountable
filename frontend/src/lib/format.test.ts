import { describe, expect, it } from 'vitest';
import { compactMoney, daysLate, longDate, money, pageRange, plural, relativeTime, shortDate } from './format';

describe('money', () => {
  it('always shows the currency', () => {
    expect(money(48000)).toBe('$48,000');
    expect(money(0)).toBe('$0');
    expect(money(1022900)).toBe('$1,022,900');
    expect(money(445525.4)).toBe('$445,525');
  });

  it('shortens axis amounts', () => {
    expect(compactMoney(120000)).toBe('$120K');
    expect(compactMoney(1200000)).toBe('$1.2M');
    expect(compactMoney(1000000)).toBe('$1M');
    expect(compactMoney(950)).toBe('$950');
    expect(compactMoney(0)).toBe('$0');
    expect(compactMoney(185500)).toBe('$186K');
  });
});

describe('dates', () => {
  it('reads like Dec 11, 2026', () => {
    expect(longDate('2026-12-11')).toBe('Dec 11, 2026');
    expect(shortDate('2026-12-04')).toBe('Dec 4');
    // A plain date is the local day, not midnight UTC.
    expect(longDate('2027-01-01')).toBe('Jan 1, 2027');
  });
});

describe('relativeTime', () => {
  const now = new Date(2026, 11, 11, 15, 0); // Friday, Dec 11, 2026, 3pm local

  it('counts minutes and hours today', () => {
    expect(relativeTime(new Date(2026, 11, 11, 14, 59, 40), now)).toBe('Just now');
    expect(relativeTime(new Date(2026, 11, 11, 14, 59), now)).toBe('1 minute ago');
    expect(relativeTime(new Date(2026, 11, 11, 14, 35), now)).toBe('25 minutes ago');
    expect(relativeTime(new Date(2026, 11, 11, 13, 50), now)).toBe('1 hour ago');
    expect(relativeTime(new Date(2026, 11, 11, 13, 0), now)).toBe('2 hours ago');
    expect(relativeTime(new Date(2026, 11, 11, 0, 5), now)).toBe('14 hours ago');
  });

  it('says Yesterday, then the weekday within the last week', () => {
    expect(relativeTime(new Date(2026, 11, 10, 23, 30), now)).toBe('Yesterday');
    expect(relativeTime(new Date(2026, 11, 7, 9, 0), now)).toBe('Monday');
    expect(relativeTime(new Date(2026, 11, 5, 9, 0), now)).toBe('Saturday');
  });

  it('gives the full date after that', () => {
    expect(relativeTime(new Date(2026, 11, 4, 9, 0), now)).toBe('Dec 4, 2026');
    expect(relativeTime('2026-10-01T09:00:00Z', now)).toBe('Oct 1, 2026');
  });
});

describe('counts', () => {
  it('says how late', () => {
    expect(daysLate(1)).toBe('1 day late');
    expect(daysLate(3)).toBe('3 days late');
  });

  it('gives the page range', () => {
    expect(pageRange(1, 50, 3214)).toBe('1–50 of 3,214');
    expect(pageRange(65, 50, 3214)).toBe('3,201–3,214 of 3,214');
    expect(pageRange(1, 50, 0)).toBe('0 of 0');
  });

  it('uses singular and plural', () => {
    expect(plural(1, 'contact')).toBe('1 contact');
    expect(plural(4, 'contact')).toBe('4 contacts');
    expect(plural(2, 'activity', 'activities')).toBe('2 activities');
  });
});

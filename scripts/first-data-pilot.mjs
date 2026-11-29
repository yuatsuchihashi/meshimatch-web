import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const pilot = JSON.parse(readFileSync(new URL('../data/first-pilot.json', import.meta.url), 'utf8'));

function minutes(clock) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)) throw new RangeError('Expected HH:MM in venue local time');
  const [hour, minute] = clock.split(':').map(Number);
  return hour * 60 + minute;
}

export function sundayOrderWindow(venue, kind, clock) {
  if (kind !== 'food' && kind !== 'drink') throw new TypeError('Expected food or drink');
  const time = minutes(clock);
  const hours = venue.regularSunday;
  if (time < minutes(hours.opens) || time >= minutes(hours.closes)) return 'closed';
  const cutoff = kind === 'food' ? hours.foodLastOrder : hours.drinkLastOrder;
  if (cutoff === null) return 'unknown';
  return time >= minutes(cutoff) ? 'past-last-order' : 'within-order-window';
}

// All adults order the same items. The group splits one table fee; no table capacity is inferred.
export function quoteOneTable(venue, { adults, seat, menuIds, capYen }) {
  if (!Number.isSafeInteger(adults) || adults < 1 ||
      !Number.isSafeInteger(capYen) || capYen < 0 ||
      !Array.isArray(menuIds) || !menuIds.length) throw new TypeError('Invalid party, basket or cap');
  const items = menuIds.map(id => venue.menu.find(item => item.id === id));
  if (items.some(item => !item)) throw new TypeError('Unknown menu item');
  const subtotalYen = items.reduce((sum, item) => sum + item.yen, 0);
  const tableFeeYen = venue.seatFeesPerTableYen?.[seat] ?? null;
  if (tableFeeYen === null || venue.minimumDrinksPerAdult === null) {
    return { subtotalYen, tableFeeYen, perAdultYen: null, result: 'unknown' };
  }
  if (items.filter(item => item.kind === 'drink').length < venue.minimumDrinksPerAdult) {
    return { subtotalYen, tableFeeYen, perAdultYen: null, result: 'minimum-order-not-met' };
  }
  const groupTotalYen = subtotalYen * adults + tableFeeYen;
  return {
    subtotalYen, tableFeeYen, groupTotalYen, perAdultYen: groupTotalYen / adults,
    result: groupTotalYen <= capYen * adults ? 'within-budget' : 'over-budget',
  };
}

export function platformEstimate(sample) {
  const waitMinutes = minutes(sample.departure) - minutes(sample.readyAtPlatform);
  if (waitMinutes < 0 || !Number.isSafeInteger(sample.typicalRideMinutes) || sample.typicalRideMinutes < 1) {
    throw new RangeError('Invalid departure or ride time');
  }
  return { waitMinutes, typicalRideMinutes: sample.typicalRideMinutes, estimatedMinutes: waitMinutes + sample.typicalRideMinutes };
}

export function preview() {
  const [ueno, kuramae] = pilot.venues;
  const options = { seat: 'concept', menuIds: ['standard-drink'], capYen: 1000 };
  return {
    checkedOn: pilot.checkedOn,
    timezone: pilot.timezone,
    ueno: {
      twoAdults: quoteOneTable(ueno, { ...options, adults: 2 }),
      fourAdults: quoteOneTable(ueno, { ...options, adults: 4 }),
      regularSunday1810: { food: sundayOrderWindow(ueno, 'food', '18:10'), drink: sundayOrderWindow(ueno, 'drink', '18:10') },
    },
    kuramae: quoteOneTable(kuramae, { ...options, seat: 'standard', menuIds: ['mission-hot-chocolate', 'chocolate-brownie'], adults: 2 }),
    rail: pilot.railSamples.map(sample => ({ from: sample.from, to: sample.to, departure: sample.departure, ...platformEstimate(sample) })),
    caveats: ['Regular Sunday only, not a live opening or seat check.', 'Rail excludes walking and uses typical ride time, not a promised arrival.'],
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  console.log(JSON.stringify(preview(), null, 2));
}

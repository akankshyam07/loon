// "What time is it in Tokyo" is a lookup, not a language question: the model cannot know the time, so code answers.
const ZONES = {
  'new york': 'America/New_York', nyc: 'America/New_York', boston: 'America/New_York', miami: 'America/New_York', toronto: 'America/Toronto',
  chicago: 'America/Chicago', 'mexico city': 'America/Mexico_City', denver: 'America/Denver',
  'los angeles': 'America/Los_Angeles', la: 'America/Los_Angeles', 'san francisco': 'America/Los_Angeles', sf: 'America/Los_Angeles', seattle: 'America/Los_Angeles', vancouver: 'America/Vancouver',
  'sao paulo': 'America/Sao_Paulo', 'buenos aires': 'America/Argentina/Buenos_Aires',
  london: 'Europe/London', dublin: 'Europe/Dublin', lisbon: 'Europe/Lisbon', paris: 'Europe/Paris', berlin: 'Europe/Berlin', madrid: 'Europe/Madrid',
  rome: 'Europe/Rome', amsterdam: 'Europe/Amsterdam', zurich: 'Europe/Zurich', stockholm: 'Europe/Stockholm', athens: 'Europe/Athens', istanbul: 'Europe/Istanbul', moscow: 'Europe/Moscow',
  cairo: 'Africa/Cairo', lagos: 'Africa/Lagos', nairobi: 'Africa/Nairobi', johannesburg: 'Africa/Johannesburg', dubai: 'Asia/Dubai',
  mumbai: 'Asia/Kolkata', delhi: 'Asia/Kolkata', 'new delhi': 'Asia/Kolkata', kolkata: 'Asia/Kolkata', india: 'Asia/Kolkata', bangalore: 'Asia/Kolkata',
  bangkok: 'Asia/Bangkok', singapore: 'Asia/Singapore', 'hong kong': 'Asia/Hong_Kong', shanghai: 'Asia/Shanghai', beijing: 'Asia/Shanghai', taipei: 'Asia/Taipei',
  seoul: 'Asia/Seoul', tokyo: 'Asia/Tokyo', japan: 'Asia/Tokyo', manila: 'Asia/Manila', sydney: 'Australia/Sydney', melbourne: 'Australia/Melbourne', auckland: 'Pacific/Auckland',
  honolulu: 'Pacific/Honolulu', utc: 'UTC', gmt: 'UTC',
  houston: 'America/Chicago', dallas: 'America/Chicago', austin: 'America/Chicago', atlanta: 'America/New_York', washington: 'America/New_York', philadelphia: 'America/New_York',
  montreal: 'America/Toronto', phoenix: 'America/Phoenix', 'las vegas': 'America/Los_Angeles', bogota: 'America/Bogota', lima: 'America/Lima', santiago: 'America/Santiago', rio: 'America/Sao_Paulo',
  vienna: 'Europe/Vienna', prague: 'Europe/Prague', warsaw: 'Europe/Warsaw', budapest: 'Europe/Budapest', brussels: 'Europe/Brussels', oslo: 'Europe/Oslo', copenhagen: 'Europe/Copenhagen',
  helsinki: 'Europe/Helsinki', kyiv: 'Europe/Kyiv', kiev: 'Europe/Kyiv', 'tel aviv': 'Asia/Jerusalem', riyadh: 'Asia/Riyadh', karachi: 'Asia/Karachi', dhaka: 'Asia/Dhaka',
  jakarta: 'Asia/Jakarta', 'kuala lumpur': 'Asia/Kuala_Lumpur', hanoi: 'Asia/Ho_Chi_Minh', perth: 'Australia/Perth', brisbane: 'Australia/Brisbane',
  // People type the zone they mean, so PST in July still shows Pacific time as the wall clock reads.
  pst: 'America/Los_Angeles', pdt: 'America/Los_Angeles', pt: 'America/Los_Angeles', est: 'America/New_York', edt: 'America/New_York', et: 'America/New_York',
  cst: 'America/Chicago', cdt: 'America/Chicago', ct: 'America/Chicago', mst: 'America/Denver', mdt: 'America/Denver', mt: 'America/Denver',
  // Countries and states that sit in one zone, since people ask for the place, not the city.
  uk: 'Europe/London', england: 'Europe/London', scotland: 'Europe/London', 'united kingdom': 'Europe/London', ireland: 'Europe/Dublin', germany: 'Europe/Berlin',
  france: 'Europe/Paris', spain: 'Europe/Madrid', italy: 'Europe/Rome', portugal: 'Europe/Lisbon', netherlands: 'Europe/Amsterdam', switzerland: 'Europe/Zurich',
  sweden: 'Europe/Stockholm', norway: 'Europe/Oslo', denmark: 'Europe/Copenhagen', finland: 'Europe/Helsinki', poland: 'Europe/Warsaw', greece: 'Europe/Athens', turkey: 'Europe/Istanbul',
  egypt: 'Africa/Cairo', nigeria: 'Africa/Lagos', kenya: 'Africa/Nairobi', uae: 'Asia/Dubai', thailand: 'Asia/Bangkok', vietnam: 'Asia/Ho_Chi_Minh', korea: 'Asia/Seoul', 'south korea': 'Asia/Seoul',
  philippines: 'Asia/Manila', 'new zealand': 'Pacific/Auckland', california: 'America/Los_Angeles', texas: 'America/Chicago',
  cet: 'Europe/Paris', bst: 'Europe/London', ist: 'Asia/Kolkata', jst: 'Asia/Tokyo', aest: 'Australia/Sydney',
};
const ASK = /^(?:what(?:'s|s| is)? (?:the )?)?(?:current |local )?time (?:now |is it )?(?:in|at) ([a-z][a-z .]*?)(?: now| today)?$|^(?:what(?:'s|s| is) )?(?:the )?(?:current |local )?([a-z][a-z .]*?) time(?: now| today)?$/;

function worldTime(key, now = new Date()) {
  const found = ASK.exec(key);
  const place = (found?.[1] || found?.[2])?.trim();
  const zone = place && ZONES[place.replace(/^the /, '')];
  if (!zone) return null;
  const opts = { timeZone: zone };
  const time = now.toLocaleTimeString([], { ...opts, hour: 'numeric', minute: '2-digit' });
  const day = now.toLocaleDateString([], { ...opts, weekday: 'long' });
  const sameDay = day === now.toLocaleDateString([], { weekday: 'long' });
  const name = place.replace(/^the /, '').replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/^(?:nyc|la|sf|uk|uae|utc|gmt|[pecm][sd]?t|cet|bst|ist|jst|aest)$/i, (m) => m.toUpperCase());
  return `It's ${time}${sameDay ? '' : ` on ${day}`} in ${name}.`;
}

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const FAR = /^(?:what (?:day|date) (?:is it|will it be)|what(?:'s| is) the date) (?:in|after) (\d{1,4}|a|one) (day|week)s?(?: from now| from today)?$|^what (?:day|date) (?:is it|is|will it be) (\d{1,4}|a|one) (day|week)s? from (?:now|today)$|^what(?:'s| is) (?:the date )?(\d{1,4}|a|one) (day|week)s? from (?:now|today)$|^(?:the date )?(\d{1,4}|a|one) (day|week)s? from (?:now|today)$/;
const AGO = /^what (?:day|date) (?:was it|was) (\d{1,4}|a|one) (day|week)s? ago$|^what(?:'s| is| was) (\d{1,4}|a|one) (day|week)s? ago$/;
const NEAR = /^what (?:day|date) (?:is|was)(?: it)? (the day after tomorrow|the day before yesterday)$|^what(?:'s| is| was) (the day after tomorrow|the day before yesterday)(?:'s date)?$/;
const NEXT_DAY = /^(?:what (?:day|date) is|what(?:'s| is) the date|what date is|when is) (next|this|on) (sunday|monday|tuesday|wednesday|thursday|friday|saturday)$/;
const YEAR_LEFT = /^(?:how many )?days (?:are )?left (?:in|of) (?:the|this) year$/;
const UNTIL = /^(?:how (?:many days|long)|days) (?:is it |are there )?(?:until|till|to|before) (?:next )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)$/;

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const HOLIDAYS = { christmas: [11, 25], 'christmas eve': [11, 24], halloween: [9, 31], "new year's day": [0, 1], 'new years day': [0, 1], 'new year': [0, 1], 'new years': [0, 1], "valentine's day": [1, 14], 'valentines day': [1, 14], valentines: [1, 14] };
const DATE_PART = "(?:the )?(?:([a-z]+) (\\d{1,2})(?:st|nd|rd|th)?|(\\d{1,2})(?:st|nd|rd|th)? (?:of )?([a-z]+)|([a-z' ]+))";
const UNTIL_DATE = new RegExp(`^(?:how (?:many (days|weeks)|long)|(days|weeks)) (?:is it |are there )?(?:until|till|to|before) ${DATE_PART}$`);
const DAY_OF_DATE = new RegExp(`^(?:what day(?: of the week)? (?:is|does|will)|when is) ${DATE_PART}(?: fall on| be on| be)?$`);

// A month and day, or a fixed-date holiday, as [month, day] or null when it is not a real date.
function calendarDate(month, day, holiday) {
  if (holiday) return HOLIDAYS[holiday.trim()] || null;
  const m = MONTHS.indexOf(String(month).slice(0, 3));
  const d = Number(day);
  if (m < 0 || d < 1 || d > 31 || !/^(?:[a-z]{3}|january|february|march|april|june|july|august|september|october|november|december)$/.test(month)) return null;
  return new Date(2024, m, d).getMonth() === m ? [m, d] : null;
}

// "How many days until Friday" and "what day is it in 10 days" depend on today's date, which the model does not have.
function dateMath(key, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const far = FAR.exec(key);
  if (far) {
    const n = far[1] || far[3] || far[5] || far[7];
    const unit = far[2] || far[4] || far[6] || far[8];
    const count = /^\d/.test(n) ? Number(n) : 1;
    const target = new Date(today);
    target.setDate(today.getDate() + count * (unit === 'week' ? 7 : 1));
    return `${count} ${unit}${count === 1 ? '' : 's'} from now is ${target.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}.`;
  }
  const ago = AGO.exec(key);
  if (ago) {
    const n = ago[1] || ago[3];
    const unit = ago[2] || ago[4];
    const count = /^\d/.test(n) ? Number(n) : 1;
    const target = new Date(today);
    target.setDate(today.getDate() - count * (unit === 'week' ? 7 : 1));
    return `${count} ${unit}${count === 1 ? '' : 's'} ago was ${target.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}.`;
  }
  const near = NEAR.exec(key);
  if (near) {
    const after = /after/.test(near[1] || near[2]);
    const target = new Date(today);
    target.setDate(today.getDate() + (after ? 2 : -2));
    return `${after ? 'The day after tomorrow is' : 'The day before yesterday was'} ${target.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}.`;
  }
  if (YEAR_LEFT.test(key)) {
    const days = Math.round((new Date(today.getFullYear(), 11, 31) - today) / 864e5);
    return days === 0 ? 'Today is the last day of the year.' : `${days} day${days === 1 ? '' : 's'} left in ${today.getFullYear()}.`;
  }
  const upcoming = NEXT_DAY.exec(key);
  if (upcoming) {
    const name = upcoming[2];
    const strict = upcoming[1] === 'next';
    const target = new Date(today);
    target.setDate(today.getDate() + ((DAYS.indexOf(name) - today.getDay() + 7) % 7 || (strict ? 7 : 0)));
    return `${strict ? 'Next ' : ''}${name.replace(/^./, (c) => c.toUpperCase())} is ${target.toLocaleDateString([], { month: 'long', day: 'numeric' })}.`;
  }
  const until = UNTIL.exec(key);
  if (until) {
    const name = until[1];
    const days = (DAYS.indexOf(name) - today.getDay() + 7) % 7 || 7;
    return `${days} day${days === 1 ? '' : 's'} until ${name.replace(/^./, (c) => c.toUpperCase())}.`;
  }
  // The next time a calendar date comes around, today included.
  const nextDate = (when) => {
    const target = new Date(today.getFullYear(), when[0], when[1]);
    return target < today ? new Date(today.getFullYear() + 1, when[0], when[1]) : target;
  };
  const label = (target) => target.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  const date = UNTIL_DATE.exec(key);
  const when = date && calendarDate(date[3] || date[6], date[4] || date[5], date[7]);
  if (when) {
    const target = nextDate(when);
    const days = Math.round((target - today) / 864e5);
    const weeks = Math.round(days / 7);
    if (days === 0) return `That's today, ${label(target)}.`;
    if (date[1] === 'weeks' || date[2] === 'weeks') return `${days} days (about ${weeks} week${weeks === 1 ? '' : 's'}) until ${label(target)}.`;
    return `${days} day${days === 1 ? '' : 's'} until ${label(target)}.`;
  }
  const dayOf = DAY_OF_DATE.exec(key);
  const named = dayOf && calendarDate(dayOf[1] || dayOf[4], dayOf[2] || dayOf[3], dayOf[5]);
  if (named) return `${label(nextDate(named))}.`;
  return null;
}

module.exports = { worldTime, dateMath };

// Arithmetic, percentages and unit conversions: numbers are code's job, so these never reach the model.
const { stripPoliteness } = require('./commands');
const LEAD = /^(?:(?:what(?:'?s| is)|how much is|calculate|calc|compute|convert)\s+)?/;

const UNITS = {
  length: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mi: 1609.344, yd: 0.9144, ft: 0.3048, in: 0.0254 },
  mass: { t: 1000, kg: 1, stone: 6.35029318, g: 0.001, mg: 1e-6, lb: 0.45359237, oz: 0.028349523125 },
  volume: { l: 1, ml: 0.001, gal: 3.785411784, qt: 0.946352946, pt: 0.473176473, cup: 0.2365882365, floz: 0.0295735295625, tbsp: 0.01478676478125, tsp: 0.00492892159375 },
  speed: { mps: 1, kph: 1 / 3.6, mph: 0.44704, kn: 0.514444 },
  time: { ms: 0.001, sec: 1, min: 60, hr: 3600, day: 86400, wk: 604800, yr: 31536000 },
};
const ALIASES = {
  m: 'm', meter: 'm', meters: 'm', metre: 'm', metres: 'm', km: 'km', kilometer: 'km', kilometers: 'km', kilometre: 'km', kilometres: 'km',
  cm: 'cm', centimeter: 'cm', centimeters: 'cm', mm: 'mm', mile: 'mi', miles: 'mi', mi: 'mi', yard: 'yd', yards: 'yd', yd: 'yd',
  foot: 'ft', feet: 'ft', ft: 'ft', inch: 'in', inches: 'in', in: 'in',
  kg: 'kg', kilo: 'kg', kilos: 'kg', kilogram: 'kg', kilograms: 'kg', g: 'g', gram: 'g', grams: 'g', mg: 'mg',
  stone: 'stone', stones: 'stone', lb: 'lb', lbs: 'lb', pound: 'lb', pounds: 'lb', oz: 'oz', ounce: 'oz', ounces: 'oz',
  l: 'l', liter: 'l', liters: 'l', litre: 'l', litres: 'l', ml: 'ml', gallon: 'gal', gallons: 'gal', gal: 'gal',
  quart: 'qt', quarts: 'qt', pint: 'pt', pints: 'pt', cup: 'cup', cups: 'cup', tbsp: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp',
  tsp: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp',
  second: 'sec', seconds: 'sec', sec: 'sec', secs: 'sec', minute: 'min', minutes: 'min', min: 'min', mins: 'min',
  hour: 'hr', hours: 'hr', hr: 'hr', hrs: 'hr', day: 'day', days: 'day', week: 'wk', weeks: 'wk', year: 'yr', years: 'yr',
  mph: 'mph', kph: 'kph', kmh: 'kph', kmph: 'kph', mps: 'mps', knot: 'kn', knots: 'kn',
  millimeter: 'mm', millimeters: 'mm', millimetre: 'mm', millimetres: 'mm', centimetre: 'cm', centimetres: 'cm',
  milligram: 'mg', milligrams: 'mg', milliliter: 'ml', milliliters: 'ml', millilitre: 'ml', millilitres: 'ml', ltr: 'l', ltrs: 'l',
  tonne: 't', tonnes: 't', tbs: 'tbsp', floz: 'floz', ms: 'ms', millisecond: 'ms', milliseconds: 'ms',
  yr: 'yr', yrs: 'yr', wk: 'wk', wks: 'wk',
  c: 'C', celsius: 'C', f: 'F', fahrenheit: 'F', k: 'K', kelvin: 'K',
};

const MONEY = String.raw`(?:usd|eur|gbp|jpy|inr|cad|aud|chf|cny|mxn|dollars?|euros?|yen|rupees)`;
const CURRENCY_ASK = new RegExp(String.raw`^(?:[$€£¥₹]\s?\d[\d.]*|\d[\d.]*\s?${MONEY}|\d[\d.]*)\s+(?:to|in|into|as)\s+(?:${MONEY}|[$€£¥₹])$`);
const label = (unit) => (unit === 'floz' ? 'fl oz' : unit);

function fmt(n) {
  if (!Number.isFinite(n)) return null;
  const s = (Math.abs(n) >= 1e9 && !(Number.isInteger(n) && Math.abs(n) < 1e15)) || (n !== 0 && Math.abs(n) < 1e-4) ? n.toPrecision(6) : String(Math.round(n * 1e4) / 1e4);
  const [int, frac] = s.split('.');
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (frac ? `.${frac}` : '');
}

// Recursive descent over + - * / ^ and parentheses; no eval.
function evaluate(src) {
  const tokens = src.match(/\d+(?:\.\d+)?|[-+*/^()]/g);
  if (!tokens || tokens.join('').length !== src.replace(/\s+/g, '').length) return null;
  let i = 0;
  const peek = () => tokens[i];
  const expr = () => {
    let v = term();
    while (peek() === '+' || peek() === '-') v = tokens[i++] === '+' ? v + term() : v - term();
    return v;
  };
  const term = () => {
    let v = unary();
    while (peek() === '*' || peek() === '/') v = tokens[i++] === '*' ? v * unary() : v / unary();
    return v;
  };
  const power = () => {
    const base = atom();
    return peek() === '^' ? (i++, base ** unary()) : base;
  };
  const unary = () => { // a minus binds looser than ^, so -2^2 is -4
    if (peek() === '-') { i++; return -unary(); }
    return power();
  };
  const atom = () => {
    if (peek() === '(') {
      i++;
      const v = expr();
      if (tokens[i++] !== ')') throw new Error('paren');
      return v;
    }
    const n = parseFloat(tokens[i++]);
    if (Number.isNaN(n)) throw new Error('num');
    return n;
  };
  try {
    const v = expr();
    return i === tokens.length ? v : null;
  } catch { return null; }
}

function convert(value, from, to) {
  const temp = (u) => u === 'C' || u === 'F' || u === 'K';
  if (temp(from) && temp(to)) {
    const c = from === 'C' ? value : from === 'F' ? (value - 32) * 5 / 9 : value - 273.15;
    return to === 'C' ? c : to === 'F' ? c * 9 / 5 + 32 : c + 273.15;
  }
  // A bare "oz" next to a volume unit means fluid ounces ("how many oz in a cup").
  if (from === 'oz' && to in UNITS.volume) from = 'floz';
  else if (to === 'oz' && from in UNITS.volume) to = 'floz';
  for (const table of Object.values(UNITS)) {
    if (from in table && to in table) return value * table[from] / table[to];
  }
  return null;
}

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const NUMBER_WORD = new RegExp(`\\b(?:(${TENS.slice(2).join('|')})(?:[ -](${ONES.slice(1, 10).join('|')}))?|(${ONES.join('|')}))\\b`, 'g');

// Spoken sums ("five plus five") only turn into digits next to an operator word, so "one gallon" stays a unit question.
function digitsForSum(q) {
  if (!/\b(?:plus|minus|times|multiplied by|divided by)\b/.test(q)) return q;
  return q.replace(NUMBER_WORD, (_, tens, unit, one) => String(one ? ONES.indexOf(one) : TENS.indexOf(tens) * 10 + (unit ? ONES.indexOf(unit) : 0)));
}

// Returns the answer text, or null when the question isn't plain math.
function calc(question) {
  const q = digitsForSum(stripPoliteness(question).toLowerCase()).replace(/[’‘]/g, "'").replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/[\s?!.=]+$/, (tail, at, all) => (tail[0] === '!' && /^\D*\d+$/.test(all.slice(0, at)) ? '!' : '')).trim(); // "5!" keeps its "!"

  const lead = q.match(LEAD)[0];
  // Rates change daily and Loon has none, so the model would invent one. Say so instead.
  if (CURRENCY_ASK.test(q.slice(lead.length))) return "I don't have live exchange rates, so I won't guess one. Search the pair (like USD to EUR) for today's rate.";
  // "15% of $80" is money: drop the symbol to calculate, put it back on the answer
  const words = q.match(/\b(dollars|bucks|euros)$/);
  const money = q.match(/[$€£]/) || (words && [words[1] === 'euros' ? '€' : '$']);
  const cash = (n) => (money ? money[0] + n.toFixed(2).replace(/\B(?=(\d{3})+\.)/g, ',') : fmt(n));
  const body = q.slice(lead.length).replace(/\bfl\.?\s*oz\b|\bfluid ounces?\b/g, 'floz').replace(/[$€£]\s*(?=\d)/g, '').replace(/\s*(?:dollars|euros|bucks)$/, '')
    .replace(/^how many (\w+) (?:are |is )?(?:in|per) (?:(?:a|an|one) |(\d+(?:\.\d+)?) )?(\w+)$/, (_, to, n, from) => `${n || 1} ${from} to ${to}`)
    .replace(/^(?:a|an|one) (\w+) (to|in|into|as) (\w+)$/, '1 $1 $2 $3').replace(/^(\d+(?:\.\d+)?) (\w+) (?:is|are|equals?) how many (\w+)$/, '$1 $2 to $3')
    .replace(/^how many (\w+) (?:is|are) (\d+(?:\.\d+)?) (\w+)$/, '$2 $3 to $1').replace(/^how long is (\d+(?:\.\d+)?) (\w+) in (\w+)$/, '$1 $2 to $3').replace(/^to\s+/, '').replace(/°|\s+degrees?(?=\s+[cfk]\b|\s+(?:celsius|fahrenheit|kelvin))/g, '').replace(/\bpercent(?:age)?\b/g, '%').replace(/\b(?:miles|mile|mi) per hour\b/g, 'mph').replace(/\b(?:kilometers|kilometres|km) per hour\b/g, 'kph').replace(/\b(?:meters|metres|m) per second\b/g, 'mps').replace(/\bkm\/h\b/g, 'kph').replace(/\bm\/s\b/g, 'mps')
    .replace(/^remainder of (\d+)\s*\/\s*(\d+)$/, '$1 mod $2')
    .replace(/^(?:(\d+)\s*(?:factorial|!)|factorial of\s+(\d+))$/, (_, a, b) => `${a || b} factorial`)
    .replace(/(\d)\s*(?:times|multiplied by)\s*(?=[\d(])/g, '$1*').replace(/(\d)\s*plus\s*(?=[\d(])/g, '$1+')
    .replace(/(\d)\s*minus\s*(?=[\d(])/g, '$1 - ').replace(/(\d)\s*(?:divided by|over)\s*(?=[\d(])/g, '$1/')
    .replace(/(\d)\s*to the (?:power(?: of)?\s*|(?=\d+(?:st|nd|rd|th) power))(?=[\d(])/g, '$1^').replace(/\^(\d+)(?:st|nd|rd|th) power\b/g, '^$1').replace(/(\d)\s*\*\*\s*(?=[\d(])/g, '$1^')
    .replace(/(\d)\s*mod(?:ulo)?\s*(?=\d)/g, '$1 mod ').replace(/(\d)\s*squared\b/g, '$1^2')
    .replace(/(\d(?:\^2)?)\s*plus\s*(?=[\d(])/g, '$1+')
    .replace(/^add\s+(-?\d+(?:\.\d+)?)\s+(?:and|to)\s+(-?\d+(?:\.\d+)?)$/, '$1+$2').replace(/^(?:multiply\s+|(?:the\s+)?product of\s+)(\d+(?:\.\d+)?)\s+(?:and|by)\s+(\d+(?:\.\d+)?)$/, '$1*$2')
    .replace(/^(?:the\s+)?cube of\s+(\d+(?:\.\d+)?)$/, '$1 cubed').replace(/^(?:the\s+)?square of\s+(\d+(?:\.\d+)?)$/, '$1^2')
    .replace(/^(double|twice|triple)\s+(\d+(?:\.\d+)?)$/, (_, word, n) => `${n} * ${word === 'triple' ? 3 : 2}`)
    .replace(/^(\d+(?:\.\d+)?)\s+with\s+(?:a\s+)?(\d+(?:\.\d+)?)\s*%\s*tip$/, '$2% tip on $1')
    .replace(/^(\d+(?:\.\d+)?)\s+(?:with|after|less)\s+(\d+(?:\.\d+)?)\s*%\s*off$/, '$2% off $1').replace(/^take\s+(\d+(?:\.\d+)?)\s*%\s*off(?:\s+of)?\s+(\d+(?:\.\d+)?)$/, '$1% off $2')
    .replace(/^add\s+(\d+(?:\.\d+)?)\s*%\s+to\s+(\d+(?:\.\d+)?)$/, '$2 + $1%').replace(/^(?:subtract|take away|remove)\s+(\d+(?:\.\d+)?)\s*%\s+from\s+(\d+(?:\.\d+)?)$/, '$2 - $1%').trim();

  let m = body.match(/^(\d+(?:\.\d+)?)\s*%\s*of\s+(\d+(?:\.\d+)?)$/);
  if (m) return `${cash(m[1] * m[2] / 100)}.`;

  // "25% of 200 plus 5" reads as the percent first, then the sum
  m = body.match(/^(\d+(?:\.\d+)?)\s*%\s*of\s+(\d+(?:\.\d+)?)\s*([+-])\s*(\d+(?:\.\d+)?)$/);
  if (m) return `${cash(m[1] * m[2] / 100 + (m[3] === '+' ? 1 : -1) * m[4])}.`;

  // "40 hours at $22.5/hr", "8 hrs @ 15 an hour"
  m = body.match(/^(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)\s+(?:at|@)\s+(\d+(?:\.\d+)?)\s*(?:\/|per|an|a)\s*(?:hr|hour|h)$/);
  if (m) return `${money ? cash(m[1] * m[2]) : fmt(m[1] * m[2])}.`;

  // "250 plus 10%", "250 minus 10%", "80 less 25%" and "19.99 + 8.5% tax"; a price (tax or two decimals) stops at cents
  m = body.match(/^(\d+(?:\.\d+)?)\s*(\+|-|plus|minus|less)\s*(\d+(?:\.\d+)?)\s*%(\s+(?:sales\s+)?(?:tax|vat|gst))?$/);
  if (m) {
    const out = m[1] * (1 + (/^(?:\+|plus)$/.test(m[2]) ? 1 : -1) * m[3] / 100);
    return `${(m[4] || /\.\d\d$/.test(m[1])) && !money ? fmt(Math.round(out * 100) / 100) : cash(out)}.`;
  }

  // "tip on 45 at 18%", "18% tip on 45", "tip 18% on 45", "tip of 18% on 45" and "45 with 18% tip"; "8.5% tax on 120" works the same way
  m = body.match(/^(?:(?:a|the)\s+)?(?:(\d+(?:\.\d+)?)\s*%\s*)?(tip|(?:sales\s+)?tax)\s+(?:(?:of\s+)?(\d+(?:\.\d+)?)\s*%\s+)?(?:on|for)\s+(?:a\s+)?(\d+(?:\.\d+)?)(?:\s+(?:bill|check|meal))?(?:\s+at\s+(\d+(?:\.\d+)?)\s*%)?$/);
  if (m && (m[1] || m[3] || m[5])) {
    const [bill, tip] = [parseFloat(m[4]), m[4] * (m[1] || m[3] || m[5]) / 100];
    const sym = money ? money[0] : '';
    const two = (n) => sym + n.toFixed(2).replace(/\B(?=(\d{3})+\.)/g, ',');
    return `${m[2] === 'tip' ? 'Tip' : 'Tax'} ${two(tip)}, total ${two(bill + tip)}.`;
  }

  // "percent change from 50 to 75"
  m = body.match(/^(?:(?:the\s+)?%\s*(?:change|increase|decrease|difference)\s+)?(?:from|between)\s+(\d+(?:\.\d+)?)\s+(?:to|and)\s+(\d+(?:\.\d+)?)$/);
  if (m && /%\s*(?:change|increase|decrease|difference)/.test(body)) {
    if (!+m[1]) return 'That starts from zero, so a percent change has no answer.';
    const pct = (m[2] - m[1]) / m[1] * 100;
    return `${pct >= 0 ? 'Up' : 'Down'} ${fmt(Math.abs(pct))}% (${fmt(+m[1])} to ${fmt(+m[2])}).`;
  }

  // "$120 split 4 ways", "split 120 between 4", "split 87.50 3 ways", "split the bill 120 in 4"
  m = body.match(/^(?:split\s+(?:the\s+(?:bill|check)\s+)?(\d+(?:\.\d+)?)\s+(?:(?:between|among|by|in)\s+(\d+)(?:\s+people)?|(\d+)\s+ways?)|(\d+(?:\.\d+)?)\s+(?:split\s+|divided\s+(?:between|among)\s+)(\d+)(?:\s+(?:ways?|people))?)$/);
  if (m) {
    const [total, ways] = [+(m[1] || m[4]), +(m[2] || m[3] || m[5])];
    if (!ways) return 'Splitting between nobody has no answer.';
    return `${cash(total / ways)} each.`;
  }

  m = body.match(/^(\d+) mod (\d+)$/);
  if (m) return +m[2] ? `${m[1]} mod ${m[2]} = ${+m[1] % +m[2]}` : 'That divides by zero, which has no answer.';

  // "3/4 of 100": a fraction is not the "/" division below, so ask for its "of" first
  m = body.match(/^(\d+)\s*\/\s*(\d+) of (\d+(?:\.\d+)?)$/);
  if (m) return +m[2] ? `${cash(m[1] / m[2] * m[3])}.` : 'That divides by zero, which has no answer.';

  m = body.match(/^(half|a third|a quarter|one third|one quarter) of (\d+(?:\.\d+)?)$/);
  if (m) return `${cash(m[2] / { half: 2, 'a third': 3, 'one third': 3, 'a quarter': 4, 'one quarter': 4 }[m[1]])}.`;

  // "15 is what percent of 60", "what percent is 15 of 60", "15 out of 60 as a percent"
  m = body.match(/^(?:(\d+(?:\.\d+)?) (?:is|out of) what (?:percent|%)(?: of)? (\d+(?:\.\d+)?)|(?:what )?(?:percent|%) is (\d+(?:\.\d+)?) (?:of|out of) (\d+(?:\.\d+)?)|(\d+(?:\.\d+)?) (?:out of|of) (\d+(?:\.\d+)?) as a (?:percent|percentage|%))$/);
  if (m) {
    const [part, whole] = [+(m[1] || m[3] || m[5]), +(m[2] || m[4] || m[6])];
    return whole ? `${fmt(part)} is ${fmt(part / whole * 100)}% of ${fmt(whole)}.` : 'That divides by zero, which has no answer.';
  }

  // "12 is 15% of what" and "15% of what is 12": the whole behind a part
  m = body.match(/^(?:(\d+(?:\.\d+)?) is (\d+(?:\.\d+)?)\s*% of what|(\d+(?:\.\d+)?)\s*% of what is (\d+(?:\.\d+)?))$/);
  if (m) {
    const [part, pct] = m[1] ? [+m[1], +m[2]] : [+m[4], +m[3]];
    return pct ? `${fmt(part)} is ${fmt(pct)}% of ${fmt(part / pct * 100)}.` : 'That divides by zero, which has no answer.';
  }

  m = body.match(/^(?:sqrt\s*\(?|sqrt of\s+|(?:the\s+)?square root of\s+)(\d+(?:\.\d+)?)\)?$/);
  if (m) return `√${m[1]} = ${fmt(Math.sqrt(m[1]))}`;

  // "log 100", "log of 1000", "ln 10"; a plain log is base 10.
  m = body.match(/^(log|ln)\s*\(?(?:of\s+)?(\d+(?:\.\d+)?)\)?$/);
  if (m) return +m[2] > 0 ? `${m[1]} ${m[2]} = ${fmt((m[1] === 'ln' ? Math.log : Math.log10)(m[2]))}` : 'That has no answer, a log needs a number above zero.';

  // "average of 4, 8, 15", "mean of 2 and 4", "average of 10 20 30" and "sum of 1 2 3"
  m = body.match(/^(?:the\s+)?(average|avg|mean|sum|total)\s+(?:of\s+)?(-?\d+(?:\.\d+)?(?:\s*(?:,|and|&|\s)\s*(?:and\s+)?-?\d+(?:\.\d+)?)+)$/);
  if (m) {
    const nums = m[2].match(/-?\d+(?:\.\d+)?/g).map(Number);
    const total = nums.reduce((a, b) => a + b, 0);
    return m[1] === 'sum' || m[1] === 'total' ? `The sum of ${nums.map(fmt).join(', ')} is ${fmt(total)}.` : `The average of ${nums.map(fmt).join(', ')} is ${fmt(total / nums.length)}.`;
  }

  // "20% more than 50", "20% less than 50"
  m = body.match(/^(\d+(?:\.\d+)?)\s*%\s*(more|less|fewer)\s+than\s+(\d+(?:\.\d+)?)$/);
  if (m) return `${cash(m[3] * (1 + (m[2] === 'more' ? 1 : -1) * m[1] / 100))}.`;

  m = body.match(/^(?:the\s+)?cube root of\s+(-?\d+(?:\.\d+)?)$/);
  if (m) return `∛${m[1]} = ${fmt(Math.cbrt(m[1]))}`;

  m = body.match(/^(\d+) factorial$/);
  if (m) return +m[1] <= 170 ? `${m[1]}! = ${fmt(Array.from({ length: +m[1] }, (_, i) => i + 1).reduce((a, b) => a * b, 1))}` : `${m[1]}! is too big for me to write out.`;

  // "5 ft 10 in to cm" and "5'10 to cm": two sizes side by side are one height
  m = body.match(/^(\d+(?:\.\d+)?)\s*(?:ft|feet|foot|')\s*(\d+(?:\.\d+)?)\s*(?:in|inch|inches|")?\s+(?:to|in|into|as)\s+([a-z]+)$/);
  if (m && ALIASES[m[3]]) {
    const inches = m[1] * 12 + +m[2];
    const out = convert(inches, 'in', ALIASES[m[3]]);
    if (out !== null) return `${m[1]} ft ${m[2]} in is about ${fmt(out)} ${m[3]}.`;
  }

  // "2 hours 30 minutes in minutes", "5 lb 8 oz to kg": two sizes of one kind side by side are one amount
  m = body.match(/^(\d+(?:\.\d+)?)\s*([a-z]+)\s+(\d+(?:\.\d+)?)\s*([a-z]+)\s+(?:to|in|into|as)\s+([a-z]+)$/);
  if (m && ALIASES[m[2]] && ALIASES[m[4]] && ALIASES[m[5]] && ALIASES[m[2]] !== ALIASES[m[4]]) {
    const [a, b, to] = [convert(+m[1], ALIASES[m[2]], ALIASES[m[5]]), convert(+m[3], ALIASES[m[4]], ALIASES[m[5]]), ALIASES[m[5]]];
    if (a !== null && b !== null && to !== 'C' && to !== 'F' && to !== 'K') return `${m[1]} ${m[2]} ${m[3]} ${m[4]} is about ${fmt(a + b)} ${m[5]}.`;
  }

  m = body.match(/^(\d+(?:\.\d+)?)\s*cubed$/);
  if (m) return `${m[1]}^3 = ${fmt(m[1] ** 3)}`;

  m = body.match(/^(\d+(?:\.\d+)?)\s*%\s*off\s+(\d+(?:\.\d+)?)$/);
  if (m) return `${money ? cash(m[2] * (1 - m[1] / 100)) : fmt(Math.round(m[2] * (1 - m[1] / 100) * 100) / 100)} after ${m[1]}% off.`; // prices stop at cents

  // "increase 80 by 20%", "reduce 80 by 20%", "20% increase on 80" and "20 percent decrease of 80"
  m = body.match(/^(?:(increase|raise|decrease|reduce|cut)\s+(\d+(?:\.\d+)?)\s+by\s+(\d+(?:\.\d+)?)\s*%|(\d+(?:\.\d+)?)\s*%\s*(increase|decrease)\s+(?:on|of|to)\s+(\d+(?:\.\d+)?))$/);
  if (m) {
    const [verb, base, pct] = m[1] ? [m[1], m[2], m[3]] : [m[5], m[6], m[4]];
    return `${cash(base * (1 + (/^(?:increase|raise)$/.test(verb) ? 1 : -1) * pct / 100))}.`;
  }

  m = body.match(/^(-?\d+(?:\.\d+)?)\s*([a-z]+)\s+(?:to|in|into|as)\s+([a-z]+)$/);
  if (m && ALIASES[m[2]] && ALIASES[m[3]]) {
    const [value, from, to] = [parseFloat(m[1]), ALIASES[m[2]], ALIASES[m[3]]];
    const out = convert(value, from, to);
    const text = out === null ? null : fmt(out);
    // speeds were rewritten to kph and mps to match them; say them the way they were typed
    const said = (u) => (u === 'kph' && /\bkm\/h\b/.test(q) ? 'km/h' : u === 'mps' && /\bm\/s\b/.test(q) ? 'm/s' : label(u));
    if (text) return `${fmt(value)} ${said(m[2])} is about ${text} ${said(m[3])}.`;
  }

  // "1.5k * 3": a k after a number means thousand, but only here, since "5 k to f" is kelvin above
  const expression = body.replace(/−/g, '-').replace(/\bpi\b|π/g, `(${Math.PI})`).replace(/(\d(?:\.\d+)?)k\b/g, '($1*1000)').replace(/[x×]/g, '*').replace(/÷/g, '/');
  if (/^[\d\s.+\-*/^()]+$/.test(expression) && /\d\s*[-+*/^][-+*/^\s]*[\d(]|\d\s*\)/.test(expression)) {
    // "555-1234" is a phone number unless asked as a question or spaced out
    if (!lead && !/[+*/^]| - /.test(expression)) return null;
    const v = evaluate(expression);
    if (v !== null && !Number.isFinite(v) && /\/\s*0+(?![\d.])/.test(expression)) return 'That divides by zero, which has no answer.';
    const text = v === null ? null : fmt(v);
    if (text) return `${body.replace(/\bpi\b/g, 'π').replace(/\*/g, '×')} = ${money ? cash(v) : text}`;
  }
  return null;
}

module.exports = { calc };

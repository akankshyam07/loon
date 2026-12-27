// Shopping Cat (DESIGN.md §3.6): numbers are computed in code, never by a model.
// Extraction order: structured data (JSON-LD / microdata / price meta) → a cached per-domain CSS extractor.

// Exact conversion constants to base units (g, ml).
const UNITS = {
  mg: ['g', 0.001], g: ['g', 1], kg: ['g', 1000], oz: ['g', 28.349523125], lb: ['g', 453.59237], lbs: ['g', 453.59237],
  ml: ['ml', 1], cl: ['ml', 10], l: ['ml', 1000], floz: ['ml', 29.5735295625], gal: ['ml', 3785.411784], qt: ['ml', 946.352946], pt: ['ml', 473.176473], gr: ['g', 1], gm: ['g', 1], ltr: ['ml', 1000], lt: ['ml', 1000],
};
const WORDS = {
  milligram: 'mg', gram: 'g', kilogram: 'kg', kilo: 'kg', ounce: 'oz', pound: 'lb', milliliter: 'ml', millilitre: 'ml', liter: 'l', litre: 'l',
  fluidounce: 'floz', gallon: 'gal', quart: 'qt', pint: 'pt',
};
const NUMBER_WORDS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
const MEASURE = /(\d+(?:[.,]\d+)?)[\s-]?(fl\.?\s?oz|fluid ounces?|(?:milli|kilo)?grams?|kilos?|milli?lit(?:er|re)s?|lit(?:er|re)s?|ounces?|pounds?|gallons?|quarts?|pints?|mg|kgs?|gr|gms?|g|lbs?|oz|ml|cl|ltrs?|lt|l|gal|qt|pt)\b/gi;
// Two measures add up only when they sit side by side ("2 lb 4 oz"), not in "16 oz (1 lb)".
const VULGAR = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
const ADJACENT = /^\.?\s*(?:and|,)?\s*$/;

// "12 x 330ml" → 3960 ml · "2 lb 4 oz" → 1020.6 g · "pack of 6" → 6 count. Returns null when nothing parses.
function parseQuantity(text) {
  if (!text) return null;
  // "1/2 gallon" is half a gallon, not two, and "1 1/2 lb" is a pound and a half.
  // "1,000 g" is a thousand, but "0,125 l" is a European decimal.
  // A dot grouping thousands before g, ml or a count unit ("1.000 g", "1.000 sheets") is not a decimal; "0.500 kg" and "1.500 l" stay decimals.
  const t = String(text).toLowerCase().replace(/(?<![\d,.])([1-9]\d{0,2})\.(?=\d{3}\s?(?:g|ml|mg|sheets?|ct|count|pcs|pieces|wipes|tablets|capsules)\b)/g, '$1').replace(/×/g, ' x ').replace(/(\d+)?\s?([½¼¾⅓⅔])/g, (_, w, f) => Number(w || 0) + VULGAR[f]).replace(/\b(two|three|four|five|six|seven|eight|nine|ten|twelve)[\s-](?=pack\b)/g, (_, w) => NUMBER_WORDS[w] + '-').replace(/(?<![\d,.])([1-9]\d{0,2}(?:,\d{3})*),(?=\d{3}(?!\d))/g, (_, d) => d.replace(/,/g, '')).replace(/(?<!half )\b(?:a|an|one)\s+(?=(?:pound|ounce|gallon|quart|pint|lit(?:er|re)|kilo(?:gram)?|gram)s?\b)/g, '1 ').replace(/\b(two|three|four|five|six|seven|eight|nine|ten|twelve)\s+(?=\d+(?:\.\d+)?\s?(?:fl\.?\s?oz|oz|ml|cl|l|g|kg|lbs?|gal|qt|pt)\b)/g, (_, w) => NUMBER_WORDS[w] + ' x ').replace(/\bhalf[- ](?:an? )?(?=gallon|liter|litre|quart|pint|pound|lb)/g, '0.5 ').replace(/\b(?:(\d+)[\s-])?([1-3])\/([2-4])\b(?=\s*(?:fl|gal|lb|oz|qt|pt|l\b|lit|kg|g\b|ml|pound|ounce|quart|pint))/g, (_, w, a, b) => Number(w || 0) + Number(a) / Number(b));
  let count = 1;
  const multi = t.match(/(\d+)\s*(?:(?:cans?|bottles?|bags?|boxes|pouches|jars|sticks)\s*)?x\s*\d/) || t.match(/(?<![a-z\d])x\s*(\d+)\s+\d/) || t.match(/(\d+)\s*[- ]?(?:pack|pk)\b/) || t.match(/(\d+)\s*(?:cans?|bottles?|bags?|boxes|pouches|jars|sticks)\s+of\s+\d/) || t.match(/\b(?:pack|pk|set|case|box|bundle) of (\d+)/) || t.match(/^\D*?(\d+)\s+-\s+\d+(?:\.\d+)?\s*[a-z.]+\s+(?:cans?|bottles?|jars|pouches)\b/);
  if (multi) count = Number(multi[1]);
  // "2 x 6 x 330 ml" is twelve cans.
  const chain = multi && t.match(/(\d+)\s*x\s*(\d+)\s*x\s*\d/);
  if (chain) count = Number(chain[1]) * Number(chain[2]);
  // "3 x 12 pack" is thirty-six, the pack size is the second number.
  const packs = multi && !chain && t.match(/(\d+)\s*x\s*(\d+)[\s-]?(?:pack|pk)\b/);
  if (packs) count = Number(packs[1]) * Number(packs[2]);
  const trailing = !multi && t.match(/[a-z.]\s*x\s*(\d+)\b(?!\s*[.,]?\d*\s*(?!(?:cans?|bottles?|bags?|packs?|pcs|ct|count|pieces)\b)[a-z])/);
  if (trailing) count = Number(trailing[1]);
  const measures = [...t.matchAll(MEASURE)].map((m) => {
    const key = m[2].replace(/[.\s]/g, '');
    const [base, factor] = UNITS[key] || UNITS[WORDS[key.replace(/s$/, '')]] || UNITS[key.replace(/s$/, '')] || [];
    return base ? { base, amount: Number(m[1].replace(',', '.')) * factor, start: m.index, end: m.index + m[0].length } : null;
  }).filter(Boolean);
  if (measures.length) {
    // In "1 kg (2 x 500 g)" the size is the measure after the x.
    const sized = multi && /x/.test(multi[0]) ? measures.filter((m) => m.start > multi.index) : measures;
    const first = (sized.length ? sized : measures)[0];
    const run = [first];
    for (const m of measures) {
      const last = run[run.length - 1];
      if (m.start >= last.end && m.base === first.base && ADJACENT.test(t.slice(last.end, m.start))) run.push(m);
    }
    const size = multi && /x/.test(multi[0]) ? first.amount : run.reduce((sum, m) => sum + m.amount, 0);
    // "24 ct, 12 oz each" and "24 count 12 fl oz" are twenty-four of the size, not one.
    const each = !multi && t.match(/(\d+)[\s-]?(?:ct|count|pcs|pieces|cans|bottles)\b[\s,;(]*(?:\d+(?:\.\d+)?\s*(?:fl\.?\s?oz|ml|cl|l)\b|\d+(?:\.\d+)?\s*[a-z.]+\s*(?:each|per)\b|\d+(?:\.\d+)?\s*(?:oz|g)\s+(?:bars?|packets?|pouches|sticks|packs?|cups?|cookies)\b)/);
    if (each) count = Number(each[1]);
    // Amazon-style variant lines: "Size: 12 oz Count: 6" is six of 12 oz.
    const labeled = !multi && !each && /\bsize:/.test(t) && t.match(/\b(?:count|item count|pack size|qty|quantity):\s*(\d+)\b/);
    if (labeled) count = Number(labeled[1]);
    return { amount: size * count, unit: first.base };
  }
  const dozen = t.match(/(?:(\d+(?:\.\d+)?)|\b(a|one)|\b(half))[\s-]?dozen\b/) || t.match(/\b(dozen)\b/);
  if (dozen) return { amount: (dozen[3] ? 0.5 : Number(dozen[1]) || 1) * 12, unit: 'count' };
  const pieces = t.match(/(\d+)[\s-]?(?:ct|count|pcs|pieces|pods|tablets|tabs|capsules|softgels|gummies|rolls|(?:tea\s)?bags|pairs|sheets|wipes|cans|bottles)\b/);
  // "12 ct (2 x 6)" spells out the same twelve, while "12 count (pack of 2)" is twenty-four.
  // "Pack of 100 count" names one number twice.
  if (pieces) {
    const sameNumber = multi && multi[1] === pieces[1] && / of /.test(multi[0]);
    const grid = multi && /x/.test(multi[0]) && t.match(/(\d+)\s*x\s*(\d+)/);
    const repeats = multi && multi[0] !== pieces[0] && !sameNumber && !(grid && Number(grid[1]) * Number(grid[2]) === Number(pieces[1]));
    return { amount: Number(pieces[1]) * (repeats ? count : 1), unit: 'count' };
  }
  if (multi) return { amount: count, unit: 'count' };
  return null;
}

function parsePrice(value) {
  if (value == null) return null;
  // "1.299,99 €" and "1 299,00 €" write the decimal comma after the thousands separator.
  // "Was $20 Now $15" and "Regular price $20 Sale price $15" are the sale price.
  // "List Price: $29.99 Price: $19.99" is a reference price followed by the real one.
  // "99¢" is cents, so it is 0.99 and not 99.
  const cents = String(value).match(/^\D*(\d+(?:\.\d+)?)\s*(?:¢|cents?\b)/i);
  if (cents) return Number(cents[1]) / 100;
  const forN = String(value).match(/\b(\d+)\s*for\s*\D*?(\d+(?:\.\d{1,2})?)/i);
  if (forN) return Number(forN[2]) / Number(forN[1]);
  // Indian grouping ("₹1,29,999") puts commas every two digits before the last three.
  // A saving ("Save $5", "$5 off", "15% off") and a deal ("Buy 2 get 1 free") are not the price.
  const text = String(value).replace(/\bbuy\s+\d+\s+get\s+\d+\s+(?:free|(?:at\s+)?\d+%\s*off|half\s+off)/gi, '').replace(/\b(?:you\s+)?save\s*\D{0,3}\d[\d.,]*%?|\d[\d.,]*%?\s*off\b/gi, '').replace(/\b(?:(?:list|typical|original)\s+price|msrp|rrp)\W{0,3}[$£€¥₹]?\s?\d[\d.,]*/gi, (g, i, str) => (/\d/.test(str.slice(i + g.length)) ? '' : g)).replace(/^.*\b(?:now|sale(?:\s+price)?|current\s+price|our\s+price)\b(?=\D{0,12}\d)/i, '').replace(/(\d),(?=\d{2},\d)/g, '$1').replace(/(\d)[.\s](?=\d{3},\d{1,2}\b)/g, '$1')
    // "$1 299.00" groups with a space and still has a decimal point.
    .replace(/([$£€¥₹]\s?\d{1,3})[ \u00a0\u202f](?=\d{3}\.\d{2}\b)/g, '$1')
    // "1 000 Kč" and "12 500 Ft" group thousands with a space and no decimals.
    .replace(/(?<![\d.,])(\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?![\d.,])/g, (g) => g.replace(/\D/g, ''))
    // "1.299 €" and "12.345 Kč" write a dot between thousands and no decimals, so 1299 and not 1.29. Dollars and pounds keep the dot as a decimal.
    .replace(/(?<![\d.,])[1-9]\d{0,2}(?:\.\d{3})+(?![\d.,])/g, (g, i, str) => (/€|₽|(?<![a-z])(?:eur|kr|kč|zł|tl|ft|rub)(?![a-z])/i.test(str) ? g.replace(/\./g, '') : g));
  // A bare number before the symbol is a count ("3 x $4", "4 payments of $25", "12 ct $4.99"), not the price.
  const symbol = text.search(/[$£€¥₹]\s?[.,]?\d/);
  const m = (symbol > 0 && /\d/.test(text.slice(0, symbol)) ? text.slice(symbol) : text).replace(/,(?=\d{3}\b)/g, '').match(/(\d+(?:[.,]\d{1,2})?|[.,]\d{2})/);
  return m ? Number(m[1].replace(',', '.')) : null;
}

const CURRENCY_SYMBOL = { USD: '$', EUR: '€', GBP: '£', JPY: '¥', INR: '₹' };

// ---------- structured data ----------
function jsonLdNodes(doc) {
  const out = [];
  for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const visit = (node) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) return node.forEach(visit);
        out.push(node);
        for (const value of Object.values(node)) visit(value);
      };
      visit(JSON.parse(script.textContent));
    } catch {
      // malformed JSON-LD is common; skip it
    }
  }
  return out;
}

const typeIs = (node, type) => [].concat(node['@type'] || []).includes(type);

function productFromLd(node) {
  const offer = [].concat(node.offers || [])[0] || {};
  const price = parsePrice(offer.price ?? offer.lowPrice);
  if (!node.name || price == null) return null;
  const rating = node.aggregateRating || {};
  return {
    name: String(node.name).trim(),
    price,
    currency: offer.priceCurrency || 'USD',
    rating: rating.ratingValue != null ? Number(rating.ratingValue) : null,
    reviewCount: rating.reviewCount != null ? Number(rating.reviewCount) : rating.ratingCount != null ? Number(rating.ratingCount) : null,
    sizeText: [node.size, node.weight?.value && `${node.weight.value} ${node.weight.unitText || node.weight.unitCode || ''}`, node.name].filter(Boolean).join(' '),
    url: node.url || offer.url || null,
  };
}

function productsFromMicrodata(doc) {
  return [...doc.querySelectorAll('[itemtype*="schema.org/Product"]')].map((el) => {
    const prop = (name) => {
      const node = el.querySelector(`[itemprop="${name}"]`);
      return node ? node.getAttribute('content') || node.textContent.trim() : null;
    };
    const price = parsePrice(prop('price'));
    const name = prop('name');
    if (!name || price == null) return null;
    return { name, price, currency: prop('priceCurrency') || 'USD', rating: parsePrice(prop('ratingValue')), reviewCount: parsePrice(prop('reviewCount')), sizeText: name, url: null };
  }).filter(Boolean);
}

function extractStructured(doc) {
  const fromLd = jsonLdNodes(doc).filter((n) => typeIs(n, 'Product')).map(productFromLd).filter(Boolean);
  const items = fromLd.length ? fromLd : productsFromMicrodata(doc);
  if (!items.length) {
    const meta = (p) => doc.querySelector(`meta[property="${p}"]`)?.getAttribute('content');
    const price = parsePrice(meta('product:price:amount') || meta('og:price:amount'));
    const name = meta('og:title') || doc.querySelector('title')?.textContent;
    if (price != null && name) items.push({ name: name.trim(), price, currency: meta('product:price:currency') || 'USD', rating: null, reviewCount: null, sizeText: name, url: null });
  }
  // De-duplicate products that appear both in a list and on their own.
  const seen = new Set();
  return items.filter((i) => !seen.has(`${i.name}|${i.price}`) && seen.add(`${i.name}|${i.price}`));
}

// ---------- per-domain extractor (CSS selectors) ----------
function applyExtractor(doc, extractor) {
  return [...doc.querySelectorAll(extractor.item)].map((card) => {
    const text = (sel) => (sel ? card.querySelector(sel)?.textContent.replace(/\s+/g, ' ').trim() : null) || null;
    const name = text(extractor.name);
    const price = parsePrice(text(extractor.price));
    if (!name || price == null) return null;
    return { name, price, currency: 'USD', rating: parsePrice(text(extractor.rating)), reviewCount: parsePrice(text(extractor.reviews)), sizeText: name, url: null };
  }).filter(Boolean);
}

const PRICE_TEXT = /[$€£¥₹]\s?\d/;
const ownText = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).filter(Boolean).join(' ');
// tag.class, keeping only classes that are valid in a selector without escaping (utility classes like "md:flex" aren't).
const cssStep = (el) => [el.tagName.toLowerCase(), ...String(el.className || '').trim().split(/\s+/).filter((c) => /^-?[_a-z][\w-]*$/i.test(c))].join('.');

// Compact "flat JSON" outline of repeated, price-bearing elements: the input format that makes LLM extraction
// reliable (NEXT-EVAL: flat JSON F1 0.96 vs slimmed HTML 0.10).
function outlineForExtractor(doc) {
  const lines = [];
  for (const el of doc.querySelectorAll('body *')) {
    if (lines.length >= 60) break;
    const own = ownText(el);
    if (!own || !(PRICE_TEXT.test(own) || el.parentElement?.textContent.match(PRICE_TEXT))) continue;
    const path = [];
    for (let n = el; n && n.tagName && n.tagName !== 'BODY' && path.length < 4; n = n.parentElement) path.unshift(cssStep(n));
    lines.push({ path: path.join(' > '), text: own.slice(0, 60) });
  }
  return lines;
}

// Fallback when the model's selectors don't work: the card is the largest ancestor of a price that holds no other
// price, and the name is the card's longest non-price text.
// ponytail: tries the first 10 prices only; a page whose first prices sit outside the listing falls through to null.
function guessExtractor(doc) {
  const prices = [...doc.querySelectorAll('body *')].filter((el) => PRICE_TEXT.test(ownText(el))).slice(0, 200);
  const relative = (card, el) => {
    const steps = [];
    for (let n = el; n && n !== card; n = n.parentElement) steps.unshift(cssStep(n));
    return steps.join(' > ');
  };
  for (const price of prices.slice(0, 10)) {
    let card = price;
    while (card.parentElement && card.parentElement.tagName !== 'BODY' && prices.filter((p) => card.parentElement.contains(p)).length === 1) card = card.parentElement;
    if (card === price) continue;
    const names = [...card.querySelectorAll('*')].filter((el) => !el.contains(price) && ownText(el) && !PRICE_TEXT.test(ownText(el)));
    const name = names.sort((a, b) => ownText(b).length - ownText(a).length)[0];
    if (!name) continue;
    const extractor = { item: cssStep(card), name: relative(card, name), price: relative(card, price) };
    if (validExtractor(doc, extractor)) return extractor;
  }
  return null;
}

// Why selectors fail, in words the model can act on for its one retry.
function explainExtractor(doc, extractor) {
  if (!extractor?.item) return 'it had no "item" selector';
  let cards;
  try {
    cards = [...doc.querySelectorAll(extractor.item)];
  } catch {
    return `"${extractor.item}" is not a valid CSS selector`;
  }
  let found;
  try {
    found = applyExtractor(doc, extractor).length;
  } catch {
    return `"${extractor.name}" or "${extractor.price}" is not a valid CSS selector`;
  }
  return `"item" matched ${cards.length} element${cards.length === 1 ? '' : 's'} and only ${found} had both a name and a price inside; "item" must match each repeated product card, and "name" and "price" must be inside it`;
}

function validExtractor(doc, extractor) {
  try {
    return extractor?.item && applyExtractor(doc, extractor).length >= 2;
  } catch {
    return false;
  }
}

// ---------- analysis ----------
const UNIT_LABEL = { g: 'per 100 g', ml: 'per 100 ml', count: 'per item' };
const UNIT_FACTOR = { g: 100, ml: 100, count: 1 };

function analyze(items, pageText = '') {
  // A "$0.00" placeholder is not a price and would win every ranking.
  const priced = items.filter((i) => i.price > 0);
  // Prices in different currencies cannot be ranked against each other (code has no exchange rates), so only the most common currency is compared.
  const currencies = {};
  for (const i of priced) currencies[i.currency || 'USD'] = (currencies[i.currency || 'USD'] || 0) + 1;
  const mainCurrency = Object.entries(currencies).sort((a, b) => b[1] - a[1])[0]?.[0];
  const enriched = priced.filter((i) => (i.currency || 'USD') === mainCurrency).map((item) => {
    const quantity = parseQuantity(item.sizeText || item.name);
    return { ...item, quantity, unitPrice: quantity ? item.price / quantity.amount : null };
  });
  // Compare unit prices only within the most common unit kind (g vs ml vs count).
  const kinds = {};
  for (const i of enriched) if (i.quantity) kinds[i.quantity.unit] = (kinds[i.quantity.unit] || 0) + 1;
  const unit = Object.entries(kinds).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const comparable = enriched.filter((i) => i.quantity?.unit === unit);

  const byPrice = [...enriched].sort((a, b) => a.price - b.price);
  const cheapest = byPrice[0];
  const bestPerUnit = comparable.length ? [...comparable].sort((a, b) => a.unitPrice - b.unitPrice)[0] : null;
  const score = (i) => i.unitPrice * (i.rating != null && i.rating < 4 ? 1.15 : 1) * (i.reviewCount != null && i.reviewCount < 20 ? 1.1 : 1);
  const bestValue = comparable.length ? [...comparable].sort((a, b) => score(a) - score(b))[0] : cheapest;

  for (const i of enriched) {
    i.warnings = [];
    if (i.sponsored) i.warnings.push('sponsored');
    if (i.reviewCount != null && i.reviewCount < 20) i.warnings.push(`only ${i.reviewCount} reviews`);
    if (i.rating != null && i.rating < 3.5) i.warnings.push(`${i.rating}★`);
    if (i.wasPrice && i.wasPrice > i.price * 1.5) i.warnings.push('suspicious "was" price');
  }
  const pageWarnings = [];
  const skipped = priced.length - enriched.length;
  if (skipped) pageWarnings.push(`${skipped} item${skipped > 1 ? 's' : ''} priced in another currency left out, since I can't convert.`);
  if (/subscribe\s*(&|and)\s*save|auto[- ]?renew|recurring delivery/i.test(pageText)) pageWarnings.push('Subscription offers on the page: check it is a one-time purchase.');
  if (/\bminimum order\b|\+\s?[$€£]\s?\d+(\.\d{2})?\s*(shipping|delivery)/i.test(pageText)) pageWarnings.push('Shipping or a minimum order changes the real price.');

  const perUnit = comparable.map((i) => i.unitPrice);
  const premium = perUnit.length > 1 ? (Math.max(...perUnit) - Math.min(...perUnit)) / Math.min(...perUnit) : 0;
  const mixedUnits = Object.keys(kinds).length > 1;
  return { items: enriched, unit, cheapest, bestPerUnit, bestValue, premium, pageWarnings, mixedUnits };
}

// Verdict lines keyed on computed facts: the Judgmental personality lives here, not in a model.
function verdict({ items, unit, cheapest, bestValue, premium, mixedUnits }, { judgmental = true } = {}) {
  if (!items.length) return { text: "I couldn't find prices I trust on this page.", mood: 'confused' };
  if (mixedUnits) return { text: `These are different kinds of products (some by weight, some by volume or count), so only total prices compare. ${short(cheapest.name)} is the cheapest at ${money(cheapest)}.`, mood: 'curious' };
  if (items.length === 1) return { text: `One product here: ${short(items[0].name)} at ${money(items[0])}. Add it to your compare basket to weigh it against others.`, mood: 'curious' };
  // With fewer than two sizes to compare there is no value ranking, only a price ranking.
  if (items.filter((i) => i.unitPrice != null && i.quantity?.unit === unit).length < 2) return { text: `I can't read the sizes here, so I can't rank value. ${short(cheapest.name)} is the cheapest at ${money(cheapest)}, but that only compares sticker prices.`, mood: 'curious' };
  const expensive = [...items].filter((i) => i.unitPrice != null).sort((a, b) => b.unitPrice - a.unitPrice)[0];
  // A winner with a weak rating or few reviews says so, so the ranking is not taken at face value.
  const heads = bestValue.warnings?.length ? ` Heads up: ${bestValue.warnings.join(', ')}.` : '';
  if (bestValue === cheapest) return { text: `${short(cheapest.name)} is the cheapest *and* the best value. Easy choice.${heads}`, mood: heads ? 'focused' : 'happy' };
  if (premium > 0.4 && expensive) {
    const sass = judgmental ? " You'd be paying for the logo." : '';
    return { text: `${short(bestValue.name)} is the best value. ${short(expensive.name)} costs ${Math.round(premium * 100)}% more ${UNIT_LABEL[unit]}.${sass}${heads}`, mood: judgmental ? 'judgy' : 'focused' };
  }
  return { text: `${short(bestValue.name)} wins ${UNIT_LABEL[unit] || 'on price'}, but it's close.${heads}`, mood: 'focused' };
}

const short = (name) => (name.length > 42 ? `${name.slice(0, 40)}…` : name);
const money = (item, value = item.price) => {
  // analyze() treats a missing currency as USD, so the display does too.
  const code = item.currency || 'USD';
  return `${CURRENCY_SYMBOL[code] || ''}${value.toFixed(2)}${CURRENCY_SYMBOL[code] ? '' : ` ${code}`}`;
};

// Markdown table for the bubble: top five by value, with badges.
function renderTable(analysis) {
  const { items, unit, cheapest, bestPerUnit, bestValue, pageWarnings, mixedUnits } = analysis;
  // The verdict says there is no value ranking in these cases, so the table must not crown a winner either.
  const valueRanked = !mixedUnits && items.filter((i) => i.unitPrice != null && i.quantity?.unit === unit).length > 1;
  const ranked = [...items].sort((a, b) => (a.unitPrice ?? Infinity) - (b.unitPrice ?? Infinity) || a.price - b.price).slice(0, 5);
  const rows = ranked.map((i) => {
    const badges = [valueRanked && i === bestValue && '🏆 value', items.length > 1 && i === cheapest && '💸 cheapest', valueRanked && i === bestPerUnit && i !== bestValue && '⚖️ per unit'].filter(Boolean);
    const per = i.unitPrice != null && i.quantity.unit === unit ? money(i, i.unitPrice * UNIT_FACTOR[unit]) : '—';
    // The bubble splits table cells on every pipe, so a name like "Brand | Product" would shift the columns.
    return `| ${short(i.name).replace(/\s*\|\s*/g, ' / ')} | ${money(i)} | ${per} | ${[...badges, ...i.warnings].join(', ')} |`;
  });
  const header = `| Item | Price | ${unit ? UNIT_LABEL[unit] : 'Per unit'} | |\n|---|---|---|---|`;
  const warnings = pageWarnings.length ? `\n\n${pageWarnings.map((w) => `⚠️ ${w}`).join('\n')}` : '';
  return `${header}\n${rows.join('\n')}${warnings}`;
}

module.exports = { parseQuantity, parsePrice, extractStructured, applyExtractor, outlineForExtractor, validExtractor, guessExtractor, explainExtractor, analyze, verdict, renderTable, money, short };

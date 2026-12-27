// Food Cat (DESIGN.md §3.7): picks from keywords, no model. Numbers only when the user asks ("Estimate calories"),
// and those are labelled estimated. Allergens are never promised.

// "$9", "€11,50", "14.00 €" or a bare "13.50" or "11" at the end of the line. "$11 - 14" is one price (the lower one)
const NUM = String.raw`\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:[.,]\d{1,2})?`;
// Words and symbols that mark a price in another currency: "kr 129", "189 kr", "22 zł", "Rs. 250", "R$ 45,90"
const CUR = String.raw`R\$|[$€£฿¥₹₩₺₴₽₫₱₪]|(?<![\w])(?:CHF|USD|EUR|GBP|THB|JPY|SEK|NOK|DKK|PLN|CZK|INR|BRL|Rs\.?|[Kk]r\.?|KR|zł|Kč)(?![\w])`;
const PRICE = new RegExp(String.raw`(${CUR})\s?(${NUM})(?:\s?[-–—]\s?(?:${NUM})(?!\s?[a-z%\d]))?|(${NUM})\s?(${CUR})|\s(\d+[.,]\d{1,2}|\d{1,3})\s*$`);
// "1,200" is twelve hundred, "1,5" and "11,50" are decimal commas
const toNumber = (s) => Number(/^\d{1,3}(,\d{3})+/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.'));
const WHOLE_CURRENCY = /^(¥|₩|JPY)$/;
// Promos, fees and add-ons share the line shape of a dish but are not dishes. "gluten-free" is a dish.
const NOT_A_DISH = /\b(off|(?<!-)free|delivery|tax|tip|service charge|discount|coupon|minimum|surcharge|bogo)\b|\b\d\s?for\s?\d\b|\b(gift cards?|reservations?|open (?:daily|\d)|opening hours|(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\s?[-–]\s?(?:mon|tue|wed|thu|fri|sat|sun))\b|^\s*(add|extra|\+)/i;
// A plain drink is not a pick for "lightest" or "vegetarian". "Beer-battered cod" and "Coffee Cake" are dishes, so the whole name must be drink words.
const DRINK = /^(?:(?:small|medium|large|regular|iced|hot|diet|zero|sparkling|still|fresh|bottled|canned|house|soft)\s+)*(?:coke|coca[- ]cola|pepsi|sprite|fanta|cola|soda|soft drink|water|acqua|agua|juice|orange juice|lemonade|tea|coffee|espresso|latte|cappuccino|beer|wine|red wine|white wine)(?:\s*\(.*\))?$/i;
// A bare whole number after these words is a table, page or serving count, not a price
const NOT_A_PRICE_NUMBER = /\b(table|section|page|step|serves?|size|no|number|pcs|pieces|(?<!of the )day|days|menu|part|course|item|call|tel|phone|open|level|floor)\s+\d+\s*$/i;
// "Pizza 14.5 (v)" or "Tacos 10 (3 pcs)": a short note after the price. It stays with the dish name.
const TRAILING_NOTE = /\s+([(\[][^()\[\]]{1,24}[)\]])$/;
// "(520 cal)", "520 kcal" or "520 calories": a number the menu states, so code can use it as it is
const CALORIES = /\s*\(?\b(\d{1,2}[,.]\d{3}|\d{2,4})\s?(?:kcal|cal(?:ories)?)\b\.?\)?/i;
const HEAVY = { fried: 3, 'deep-fried': 4, crispy: 2, battered: 3, breaded: 2, creamy: 2, cream: 2, cheese: 1.5, cheesy: 2, alfredo: 3, aioli: 2, mayo: 2, butter: 1.5, bacon: 2, sausage: 2, loaded: 2, smothered: 2, gravy: 2, carbonara: 3, ranch: 1.5, hollandaise: 2, tempura: 3, gratin: 2, korma: 2, fries: 2, chips: 2, poutine: 3, katsu: 3, tonkatsu: 3, masala: 2, parmigiana: 2, 'double': 1.5, pastry: 2, brownie: 3, sundae: 3, cheesecake: 3, tiramisu: 3, milkshake: 3, 'ice cream': 2, pie: 2, 'cinnamon roll': 3, cheeseburger: 2, 'pulled pork': 2, 'pork belly': 3, 'chicken parmesan': 2, 'veal parmesan': 2, 'onion rings': 3, wings: 2, nachos: 2, quesadilla: 2, melt: 2, buffalo: 2, sticks: 2, tots: 2, 'corn dog': 3, calzone: 2, samosas: 2, churros: 3, donuts: 3, doughnuts: 3, waffles: 2, pancakes: 2, 'french toast': 2, pizza: 2, lasagna: 2, lasagne: 2, cake: 2, crumble: 2, gelato: 2, caesar: 2, cobb: 2 };
const LIGHT = { grilled: -2, steamed: -3, baked: -1, roasted: -1, poached: -2, salad: -2, broth: -2, 'raw': -1, sashimi: -2, vinaigrette: -1, greens: -1, vegetable: -1, veggie: -1, lean: -2 };
const PROTEIN = /\b(chicken|turkey|salmon|tuna|shrimp|prawns?|beef|steak|pork|tofu|tempeh|egg whites?|eggs?|lentils?|chickpeas?|beans|edamame|greek yogurt|cod|fish|seitan|falafel|lamb|duck|paneer|dal|chana)\b/gi;
// Classic recipes hide meat or fish in these dishes (anchovy in Caesar, bacon in Cobb, guanciale in carbonara, beef stock in French onion)
const MEAT = /\b(chicken|turkey|beef|steak|pork|bacon|ham|sausage|salami|pepperoni|lamb|veal|venison|duck|prosciutto|chorizo|meatballs?|(?:ham|cheese)?burger|hot dogs?|brisket|pastrami|ribs|anchov(y|ies)|fish|salmon|tuna|shrimp|prawns?|cod|crab|lobster|clams?|mussels|oysters?|scallops?|squid|calamari|octopus|gelatin|pancetta|guanciale|mortadella|bresaola|bolognese|ragu|carbonara|caesar|cesar|cobb|fish sauce|french onion|gyros?|doner|shawarma|schnitzel|paella|bouillabaisse|poke|sashimi|sushi|nigiri|maki|crudo|carpaccio|tartare|yellowtail|hamachi|dashi|tonkotsu|cheesesteak|blt|reuben|meat|meatloaf|gumbo|jambalaya|carne|carnitas|al pastor|lox|ceviche|foie gras|escargot|unagi|eel|ramen|nicoise|surf and turf|sloppy joes?|bangers|haggis|wings?|dumplings?|gyoza|potstickers?|wontons?|siu mai|shumai|lasagn[ae]|pho|banh mi|california roll|corn dogs?|pigs in a blanket|shepherd'?s pie|cottage pie|bulgogi|mapo|bibimbap|miso soup|tom kha|tom yum|worcestershire|lard|bone broth|poutine|tonkatsu|rogan josh|keema|kebabs?|kababs?|club sandwich|benedict|chef['’]?s salad|tonno|capricciosa|gai|goong|diavola|salsiccia|acciughe|frutti di mare|mariscos|zuppa toscana|pot roast|scotch eggs?|kra\s?pao|kra\s?pow|krapao|gra\s?pao|lar?b|satay|hawaiian|loco moco|spam|chicharr(?:o|ó)ns?|birria|souvlaki|pollo|jamon|pescado|cerdo|ternera|atun|gambas|calamares|camarones|carne asada|pulpo|bacalao)\b/i;
// "veggie burger" and friends name a meat dish on purpose without meat
const MEAT_FREE = /\b(veggie|veg|vegetable|vegetarian|vegan|plant-based|meatless|impossible|beyond|cauliflower|spinach|mushroom|paneer|halloumi|tofu|black bean|bean|garden|lentil|chickpea|jackfruit|soy|quinoa|tempeh|seitan|(?:meat|beef|pork|chicken|fish|lamb|turkey)-(?:free|less))\s+(?:(?:meat|beef)\s+)?(?:(?:ham|cheese)?burgers?|sausages?|hot dogs?|meatballs?|bacon|chicken|ribs|wings?|dumplings?|gyoza|potstickers?|wontons?|lasagn[ae]|poutine|pho|kebabs?|kababs?|carnitas|bolognese|ragu|banh mi|nuggets?|reuben|ramen|benedict)\b/gi;
// "Gyoza (veg)", "Wonton Soup [V]" and "Curry (GF, VG)": the menu itself says vegetarian, so implied meat in the dish name does not count
const VEG_MARK = /[(\[]\s*(?:(?:gf|df|n|vg|ve|v|veg|vegan|vegetarian)\s*[,/&]\s*)*(?:vg|ve|v|veg|vegan|vegetarian)(?:\s*[,/&]\s*(?:gf|df|n|vg|ve|v|veg|vegan|vegetarian))*\s*[)\]]/i;
// The dish names itself vegan ("chay" is Vietnamese for vegetarian, as in "Pho Chay"), so "Vegan Bacon Cheeseburger" or "Plant Based Chicken Sandwich" has no meat or fish whatever else its name says
const NAMED_VEGAN = /\b(vegan|plant[- ]based|chay)\b/i;
const MEAT_PROTEIN = /\b(chicken|turkey|beef|steak|pork|shrimp|prawns?|salmon|tuna|cod|fish|lamb|duck)\b/gi;
const TIPS = [
  [/\bdressing\b/i, 'Ask for the dressing on the side.'],
  [/\baioli|mayo\b/i, 'Skip or halve the aioli/mayo.'],
  [/\bfries\b/i, 'Swap the fries for a side salad.'],
  [/\bcream(y)? sauce|alfredo|carbonara\b/i, 'Ask for a tomato or olive-oil sauce instead of cream.'],
  [/\bcheese\b/i, 'Ask for light cheese.'],
  [/\bfried|crispy|battered\b/i, 'Ask if it can be grilled instead of fried.'],
  [/\bbun|bread|brioche\b/i, 'Lettuce wrap instead of the bun.'],
];

// Menu items from plain text: a line with a price, optionally followed by a description line.
function extractMenu(text) {
  // "Rösti 13.-" is the Swiss way to write a whole-franc price. "Burger 12 • Salad 9" is two dishes on one line.
  const lines = text.split('\n').flatMap((l) => {
    const parts = l.split(/\s+[•·]\s+/);
    return parts.length > 1 && parts.every((p) => PRICE.test(p.replace(CALORIES, '')) && /[^\d\s$€£.,]/.test(p)) ? parts : [l];
  }).map((l) => l.replace(/(\d)\.[-–—]+(?=\s|$)/g, '$1').replace(/\s+/g, ' ').trim()).filter(Boolean).reduce((out, l) => {
    // Pasted web menus often put the price on its own line under the dish name. A bare number only counts under a short name.
    const prev = out[out.length - 1];
    const alone = new RegExp(String.raw`^(?:(?:${CUR})\s?(?:${NUM})|(?:${NUM})\s?(?:${CUR})|(\d+[.,]\d{1,2}|\d{1,3}))$`).exec(l);
    if (alone && prev && !PRICE.test(prev) && /[a-z]/i.test(prev) && (!alone[1] || (prev.length <= 40 && !/\d/.test(prev)))) {
      // Name, then description, then price: the price belongs to the name line above the description
      const name = out[out.length - 2];
      if (name && (prev.includes(',') || prev.length > 40) && name.length <= 40 && name.length < prev.length && !/[,.:;\d]/.test(name) && !PRICE.test(name)) out.splice(-2, 2, `${name} ${l}`, prev);
      else out[out.length - 1] = `${prev} ${l}`;
    } else out.push(l);
    return out;
  }, []);
  const items = [];
  for (let i = 0; i < lines.length; i++) {
    const cal = lines[i].match(CALORIES);
    // "Bowl 14 | 450 cal" or "Burger 12 - 850 cal" leaves the divider behind, which would hide the price at the end of the line
    const full = cal ? lines[i].replace(CALORIES, '').replace(/\s*[|/·•,\-–—]\s*$/, '').trim() : lines[i];
    const tn = full.match(TRAILING_NOTE);
    const note = tn && full.slice(0, tn.index).match(new RegExp(PRICE.source, 'g'))?.length === 1 ? tn[1] : '';
    const line = note ? full.slice(0, tn.index) : full;
    const m = line.match(PRICE);
    if (!m || NOT_A_DISH.test(line) || NOT_A_PRICE_NUMBER.test(line)) continue;
    // "Soup $6 | Bowl $8": the dish is the text before the first price
    const name = (line.match(new RegExp(PRICE.source, 'g')).length > 1 ? line.slice(0, m.index) : line.replace(PRICE, '')).replace(/\s\d{1,3}\s*\/\s*$/, '').replace(/[.,·…\-–—|/*†\s]+$/, '').replace(/^[.·…\-–—|\s]+/, '').replace(/\s{2,}/g, ' ').trim();
    if (!name || name.length > 80) continue;
    const dish = note && !name.includes(note) ? `${name} ${note}` : name;
    const next = lines[i + 1];
    // "Veggie Bowl 12 | 480 cal" is the next dish, not this one's description, once its calories are out of the way
    const description = next && !PRICE.test(next.replace(CALORIES, '').replace(/\s*[|/·•,\-–—]\s*$/, '')) && next.length > 15 ? next : '';
    items.push({ name: dish, price: toNumber(m[2] || m[3] || m[5]), currency: m[1] || m[4] || '$', description, ...(cal && { calories: Number(cal[1].replace(/[,.]/, '')) }) });
  }
  return items;
}

function score(item) {
  const text = `${item.name} ${item.description}`.toLowerCase();
  // "chicken-fried steak" is a beef dish with a chicken-style crust, not chicken, and "chicken-free" or "vegan chicken" has none
  const proteinText = text.replace(/\b(chicken|country)[- ]fried\b/g, 'fried').replace(MEAT_FREE, '').replace(/\b[a-z]+-(?:free|less)\b/g, '');
  const vegan = NAMED_VEGAN.test(item.name);
  let heaviness = 0;
  const reasons = [];
  for (const [word, weight] of Object.entries({ ...HEAVY, ...LIGHT })) {
    if (new RegExp(`\\b${word}\\b`).test(text)) {
      heaviness += weight;
      reasons.push(word);
    }
  }
  let proteins = [...new Set(((vegan ? proteinText.replace(MEAT_PROTEIN, '') : proteinText).match(PROTEIN) || []).map((p) => p.toLowerCase()))];
  // "beer-battered cod" is one fish, not two proteins
  if (proteins.some((p) => ['salmon', 'tuna', 'cod'].includes(p))) proteins = proteins.filter((p) => p !== 'fish');
  return { ...item, heaviness, reasons, proteins, likelyVegetarian: vegan || VEG_MARK.test(item.name) || !MEAT.test(text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(MEAT_FREE, '').replace(/\b[a-z]+-(?:free|less)\b/g, '')), tips: TIPS.filter(([re]) => re.test(text)).map(([, tip]) => tip) };
}

const GOALS = {
  lightest: { title: 'Lightest picks', sort: (a, b) => a.heaviness - b.heaviness },
  // Calories the menu lists beat guessing from the wording
  listed: { title: 'Lightest picks (by listed calories)', sort: (a, b) => (a.calories ?? Infinity) - (b.calories ?? Infinity) || a.heaviness - b.heaviness },
  protein: { title: 'Probably highest protein', sort: (a, b) => b.proteins.length - a.proteins.length || a.heaviness - b.heaviness, filter: (i) => i.proteins.length },
  vegetarian: { title: 'Likely vegetarian', sort: (a, b) => a.heaviness - b.heaviness, filter: (i) => i.likelyVegetarian },
};

function recommend(items, goal = 'lightest', { count = 3, vegetarianOnly = false, judgmental = true } = {}) {
  if (goal === 'lightest' && items.filter((i) => i.calories).length >= 2) goal = 'listed';
  const { title, sort, filter } = GOALS[goal];
  const dishes = items.filter((i) => !DRINK.test(i.name));
  if (dishes.length) items = dishes;
  const picks = items.map(score).filter(filter || (() => true)).filter((i) => !vegetarianOnly || i.likelyVegetarian).sort(sort).slice(0, count);
  if (!picks.length) return { text: `Nothing on this menu looks ${goal === 'vegetarian' ? 'vegetarian' : 'like a match'}.`, mood: 'confused' };
  const lines = picks.map((p) => {
    const why = p.reasons.length ? ` (${p.reasons.join(', ')})` : '';
    const protein = goal === 'protein' ? ` · protein from ${p.proteins.join(', ')}` : '';
    const tip = p.tips[0] ? `\n  _Tip: ${p.tips[0]}_` : '';
    const listed = p.calories ? ` · ${p.calories} cal listed` : '';
    return `- **${p.name}**${p.price ? ` ${p.currency || '$'}${(p.currency || '$').length > 1 ? ' ' : ''}${WHOLE_CURRENCY.test(p.currency) ? p.price.toLocaleString('en-US') : p.price.toFixed(2)}` : ''}${listed}${why}${protein}${tip}`;
  });
  const note = goal === 'vegetarian' ? '\n\nBased on ingredients listed; ask the restaurant about allergens and hidden meat stocks.' : goal === 'listed' ? '\n\nCalories are the ones printed on the menu. Dishes without a number come last.' : '\n\nFrom menu wording only: no numbers here. Tap "Estimate calories" for rough estimates.';
  const heavy = items.map(score).sort((a, b) => b.heaviness - a.heaviness)[0];
  const quip = judgmental && ['lightest', 'listed'].includes(goal) && heavy && heavy.heaviness >= 5 && (!vegetarianOnly || heavy.likelyVegetarian) ? `\n\nTiny warning: ${heavy.name} is probably doing crimes.` : '';
  const filtered = vegetarianOnly && goal !== 'vegetarian' ? '\n\n_Only vegetarian picks, because you asked me to remember that._' : '';
  return { text: `**${title}**\n${lines.join('\n')}${note}${filtered}${quip}`, mood: quip ? 'judgy' : 'happy' };
}

module.exports = { extractMenu, score, recommend };

// Deterministic writing/dev helpers (DESIGN.md §3.8–3.9): JSON → DTO with quicktype, grammar fixes with Harper.
// Both are open source and run locally; neither is a model.

const DTO_LANGUAGES = {
  java: { lang: 'java', options: { 'just-types': 'true', 'array-type': 'list' }, label: 'Java' },
  typescript: { lang: 'typescript', options: { 'just-types': 'true' }, label: 'TypeScript' },
  kotlin: { lang: 'kotlin', options: { 'just-types': 'true' }, label: 'Kotlin' },
};

function keysOf(value) {
  if (Array.isArray(value)) return value.flatMap(keysOf);
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([k, v]) => [k, ...keysOf(v)]);
}

// JSON copied from a README, chat or JS source often sits in a ``` fence, or is a JS object literal: trailing commas,
// single quotes, unquoted keys, comments. The retry rewrites those outside of strings so JSON.parse can take it.
// NaN, Infinity and undefined have no JSON form; the field is kept as null so the other fields still convert.
const PYTHON_LITERALS = { True: 'true', False: 'false', None: 'null', NaN: 'null', Infinity: 'null', undefined: 'null' };

function looseToJson(text) {
  let out = '';
  for (let i = 0; i < text.length; ) {
    const c = text[i];
    if (c === '"' || c === "'" || c === '“' || c === '”') {
      // Word processors and chat apps turn straight quotes into curly ones, which open and close with either glyph.
      const curly = c === '“' || c === '”';
      const closes = (ch) => (curly ? ch === '“' || ch === '”' : ch === c);
      let j = i + 1;
      let body = '';
      while (j < text.length && !closes(text[j])) {
        if (text[j] === '\\' && j + 1 < text.length) body += text[j++];
        body += text[j++];
      }
      if (c !== '"') body = body.replace(/\\'/g, "'").replace(/(^|[^\\])"/g, '$1\\"');
      out += `"${body}"`;
      i = j + 1;
    } else if (text.startsWith('//', i) || text.startsWith('/*', i)) {
      const line = text.startsWith('//', i);
      const end = text.indexOf(line ? '\n' : '*/', i);
      i = end < 0 ? text.length : end + (line ? 0 : 2);
    } else if (text.startsWith('...', i) || c === '…') {
      // Docs write "..." where more items would go. It carries no field, so drop it and the comma after it.
      i += c === '…' ? 1 : 3;
      const comma = /^\s*,/.exec(text.slice(i));
      if (comma) i += comma[0].length;
    } else if (c === '}' || c === ']') {
      out = out.replace(/,\s*$/, '') + c;
      i++;
    } else if (text.startsWith('-Infinity', i)) {
      out += 'null';
      i += 9;
    } else if (/[A-Za-z_$]/.test(c)) {
      const word = /^[\w$]+/.exec(text.slice(i))[0];
      const isKey = /^\s*:/.test(text.slice(i + word.length)) && !/^(true|false|null)$/.test(word);
      out += isKey ? `"${word}"` : PYTHON_LITERALS[word] ?? word;
      i += word.length;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

// Splits text like `{...}{...}` or two pretty-printed objects separated by a blank line into its top-level values.
function topLevelValues(text) {
  const parts = [];
  let depth = 0;
  let from = 0;
  let quote = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = '';
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '{' || c === '[') depth++;
    else if ((c === '}' || c === ']') && depth > 0 && --depth === 0) {
      parts.push(text.slice(from, i + 1));
      from = i + 1;
    }
  }
  return parts.filter((p) => p.trim());
}

// Tries the text as JSON, then as a JS/Python literal, then with prose cut off before the first and after the last
// bracket ("Here is the response: {...} hope that helps"), then as JSON lines (one object per line, becomes an array), then as several values pasted one after another.
function parseJson(text) {
  const value = parseJsonText(text);
  // Logs and API consoles show a response as a string ("{\"a\":1}"), or as that string without its outer quotes.
  if (typeof value === 'string' && /^\s*[{[]/.test(value)) return parseJsonText(value);
  return value;
}

// Copies from a web page or editor often carry non-breaking spaces, HTML-escaped quotes or a line-number gutter.
function unclutter(text) {
  let t = String(text).replace(/[\u00a0\u2007\u202f]/g, ' ');
  if (/&quot;/.test(t)) t = t.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const lines = t.split('\n').filter((l) => l.trim());
  if (lines.length > 1 && lines.every((l) => /^\s*\d+(?:\s*[|:.)]\s*|\s+)\S/.test(l) || /^\s*\d+\s*[|:.)]?\s*$/.test(l))) {
    t = t.replace(/^[ \t]*\d+(?:[ \t]*[|:.)][ \t]?|[ \t]+|[ \t]*$)/gm, '');
  }
  return t;
}

function parseJsonText(text) {
  try {
    return parseJsonRaw(text);
  } catch (err) {
    const cleaned = unclutter(text);
    if (cleaned === String(text)) throw err;
    return parseJsonRaw(cleaned);
  }
}

function parseJsonRaw(text) {
  const json = String(text).replace(/^\s*```\w*\s*\n?|\n?\s*```\s*$/g, '');
  const attempt = (s) => {
    try {
      return { value: JSON.parse(s) };
    } catch {
      try {
        return { value: JSON.parse(looseToJson(s)) };
      } catch {
        return null;
      }
    }
  };
  const whole = attempt(json);
  if (whole) return whole.value;
  const start = json.search(/[{[]/);
  const end = Math.max(json.lastIndexOf('}'), json.lastIndexOf(']'));
  const inner = start >= 0 && end > start ? attempt(json.slice(start, end + 1)) : null;
  if (inner) return inner.value;
  const lines = json.split('\n').map((l) => l.trim()).filter(Boolean);
  const rows = lines.length > 1 ? lines.map(attempt) : [];
  if (rows.length && rows.every((r) => r && r.value && typeof r.value === 'object')) return rows.map((r) => r.value);
  const pieces = topLevelValues(json);
  const many = pieces.length > 1 ? pieces.map(attempt) : [];
  if (many.length && many.every((r) => r && r.value && typeof r.value === 'object')) return many.map((r) => r.value);
  if (/^\s*[{[]\s*\\"/.test(json)) return JSON.parse(`"${json.trim()}"`);
  JSON.parse(json);
}

// JSON.parse turns 10.0 into the integer 10, so a price would become `long`. Only types are generated, so a written
// decimal point or exponent (1e3) is kept by giving the sample a fraction. Strings are skipped so quoted text is left alone.
const keepDecimals = (text) => String(text).replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|(?<![\w.])(-?\d+)(?:\.0+(?![\w.])|(?:\.\d+)?[eE][+-]?\d+(?![\w.]))/g, (m, int) => (int === undefined ? m : `${int}.5`));

// quicktype renames a key that is a Java keyword ("class" becomes rootClass), so plain getters would never bind to it.
const JAVA_KEYWORDS = new Set('abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null'.split(' '));

// Kotlin has its own hard keywords, and quicktype renames those keys the same way.
const KOTLIN_KEYWORDS = new Set('as break class continue do else false for fun if in interface is null object package return super this throw true try typealias typeof val var when while'.split(' '));

// With Jackson, quicktype wraps the classes in a mapper, converters and fromJson helpers. Only the annotated classes are wanted.
// quicktype also marks every field in the sample required=true, which makes Jackson reject any payload that omits one.
const trimKotlinJackson = (code) => code
  .replace(/^[ \t]*@get:JsonProperty\(required=true\)@field:JsonProperty\(required=true\)\n/gm, '')
  .replace(/, required=true/g, '')
  .replace(/^\/\/ [\s\S]*?(?=^package )/m, '')
  .replace(/^package .*\n\n?/m, '')
  .replace(/^import (?!com\.fasterxml\.jackson\.annotation\.\*|java\.time\.).*\n/gm, '')
  .replace(/^@Suppress\("UNCHECKED_CAST"\)\n[\s\S]*?^\}\)\n\n?/m, '')
  .replace(/^val mapper = [\s\S]*?^}\n\n?/m, '')
  .replace(/^\) \{\n[\s\S]*?^}\n/gm, ')\n')
  .trim();

async function jsonToDto(json, language = 'java', name = 'Root') {
  const { quicktype, InputData, jsonInputForTargetLanguage } = await import('quicktype-core');
  const { lang, options, label } = DTO_LANGUAGES[language];
  // A top-level array (a typical API response) means "one of these"; Java renders nothing for it, so type the elements.
  const parsed = parseJson(keepDecimals(json));
  const samples = Array.isArray(parsed) ? parsed : [parsed];
  const objects = samples.filter((v) => v && typeof v === 'object' && !Array.isArray(v));
  if (!objects.length) return "That JSON has no fields (just plain values), so there are no types to make from it.";
  if (objects.every((o) => !Object.keys(o).length)) return 'That JSON is empty, so there are no fields to make types from.';
  // Plain getters only bind to JSON keys that are already simple lowercase words. Any other key (first-name, created_at,
  // userId) needs Jackson's @JsonProperty or Spring Boot silently leaves the field null.
  const needsNames = lang === 'java' && keysOf(parsed).some((k) => !/^[a-z][a-z0-9]*$/.test(k) || JAVA_KEYWORDS.has(k));
  const kotlinNames = lang === 'kotlin' && keysOf(parsed).some((k) => !/^[a-z][a-zA-Z0-9]*$/.test(k) || KOTLIN_KEYWORDS.has(k));
  const generate = async (inferMaps) => {
    const input = jsonInputForTargetLanguage(lang);
    await input.addSource({ name, samples: objects.map((v) => JSON.stringify(v)) });
    const inputData = new InputData();
    inputData.addInput(input);
    // JSON.parse leaves dates as strings, so a TypeScript `Date` field would fail at runtime. Java and Kotlin map them with Jackson.
    const result = await quicktype({ inputData, lang, inferMaps, inferDateTimes: lang !== 'typescript', rendererOptions: needsNames ? { framework: 'jackson', 'array-type': 'list' } : kotlinNames ? { framework: 'jackson' } : options });
    if (kotlinNames) return trimKotlinJackson(result.lines.join('\n'));
    const java = result.lines.join('\n').replace(/^\/\/ Converter\.java[\s\S]*?(?=^\/\/ \w+\.java$)/m, '').replace(/^\/\/ .*\n\n?/m, '').replace(/^package (?:io\.)?quicktype;?\n\n?/gm, '');
    // A union class (mixed array) keeps quicktype's IOException import after its converter code is trimmed away.
    const unused = java.replace(/^import java\.io\.IOException;\n\n?/gm, '');
    return (/\bIOException\b/.test(unused) ? java : unused).trim();
  };
  // Keys like "2024-01" or "my key" make quicktype read the whole object as a Map, which leaves no class to show (an empty
  // block in TypeScript, converter boilerplate in Java). Pasting an object means wanting its fields, so retry without maps.
  let code = await generate(true);
  // Kotlin renders the map as a class that extends HashMap, which is not a field list either.
  if (!/\b(class|interface)\s+(?!Converter\b)\w/.test(code) || /^class \w+\(.*\) : HashMap</m.test(code)) code = await generate(false);
  const each = Array.isArray(parsed) ? ' (one per item in the array)' : '';
  return `**${label} types**${each}\n\`\`\`${lang}\n${code}\n\`\`\``;
}

let linterPromise = null;
function linter() {
  linterPromise ??= (async () => {
    const [{ LocalLinter }, { binaryInlined }] = await Promise.all([import('harper.js'), import('harper.js/binaryInlined')]);
    const instance = new LocalLinter({ binary: binaryInlined });
    await instance.setup();
    return instance;
  })();
  return linterPromise;
}

// Words that are not typos, so a spelling "fix" would damage them: code identifiers (useState), stretched words (sooo)
// and vowel-less abbreviations (tmrw → thaw).
// "enquire" is British English that Harper does not know and would turn into "esquire".
const NOT_A_TYPO = /[a-z][A-Z]|(.)\1\1|^[^aeiouyAEIOUY]+$|^[Ee]nquir/;
// Spellings that only differ by regional convention (colour/color, cancelled/canceled, organise/organize, centre/center).
const dialectKey = (w) => w.toLowerCase().replace(/ou/g, 'o').replace(/ll/g, 'l').replace(/is(e|ing|ation)/g, 'iz$1').replace(/yse/g, 'yze').replace(/re\b/g, 'er');
const CHAT_SHORTHAND = new Set('u ur ok k lol omg ty thx pls plz idk imo brb sec ya'.split(' '));

// Harper only knows English and "fixes" other languages into nonsense (Hola → Hold), so a text of three or more words
// with no common English word in it is left alone, unless most of its words are one typo away from a real English word
// ("teh quick brown fox"). "a", "no" and "me" are left out because Spanish and Italian use them too.
const ENGLISH_WORDS = new Set('the an and or but of to in on at for with is are was were be been am i you he she it we they my your this that these those not no do does did have has had will would can could should there their from as if so what when'.split(' '));
function looksEnglish(text) {
  const words = String(text).toLowerCase().match(/[\p{L}']+/gu) || [];
  return words.length < 3 || words.some((w) => ENGLISH_WORDS.has(w));
}

function isSubsequence(small, big) {
  let i = 0;
  for (const c of big) if (c === small[i]) i++;
  return i === small.length;
}

function editDistance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

// Applies Harper's first suggestion for each problem, re-linting after every change so spans stay valid.
// Chat shorthand is skipped: Harper turns "u" into "uh", "thx" into "the" and "lol" into "loll".
async function fixGrammar(text) {
  const harper = await linter();
  if (!looksEnglish(text)) {
    const words = text.match(/[A-Za-z']+/g) || [];
    const misspelled = (await harper.lint(text)).filter((l) => ['Spelling', 'Typo'].includes(l.lint_kind())).length;
    if (misspelled * 2 >= words.length || !words.length) return { fixed: text, changes: [], notEnglish: true };
  }
  // Harper misses "your" for "you're" before these words. "your welcome message" and "your not-for-profit" stay as written.
  let fixed = text.replace(/\b(your)(?=\s+(?:the|an?|going|not|welcome(?=\s*(?:[.!?,]|$)|\s+to\b))(?![\w-]))/gi, (w) => (/^Y/.test(w) ? "You're" : "you're"));
  const changes = fixed === text ? [] : ['your → you\'re'];
  // Some of Harper's suggestions are wrong or undo each other, so a span is tried once and a few kinds are skipped:
  // an already capitalized word "fixed" to ALL CAPS (Sam → SAM) and a word cut to one letter (im → i, which loses the "am").
  const tried = new Set();
  // Harper lists "writhing" before "writing" for "writting", so a spelling fix prefers the word with a doubled letter collapsed.
  const best = (l) => {
    const word = fixed.slice(l.span().start, l.span().end).toLowerCase();
    const all = l.suggestions();
    if (l.lint_kind() !== 'Spelling') return all[0];
    const undoubled = all.find((s) => s.get_replacement_text().toLowerCase() === word.replace(/(.)\1/, '$1'));
    // A dropped letter is the usual typo, so "wich" becomes "which" before "wish" (Harper lists the substitution first).
    return undoubled || all.find((s) => s.get_replacement_text().length === word.length + 1 && isSubsequence(word, s.get_replacement_text().toLowerCase())) || all[0];
  };
  const usable = (l) => {
    const { start, end } = l.span();
    const word = fixed.slice(start, end);
    const first = best(l);
    if (!first || CHAT_SHORTHAND.has(word.toLowerCase()) || tried.has(`${start}:${word}`)) return false;
    // Part of a file name (config.yaml), a hashtag, a @handle or a $VARIABLE is not prose.
    if (/[#@$\/\\]/.test(fixed[start - 1] || '') || /\w\./.test(fixed.slice(start - 2, start)) || /^\.\w/.test(fixed.slice(end, end + 2))) return false;
    const to = first.get_replacement_text();
    // An unknown name has no near match ("Akankshya" → "Changsha"), and en dashes in phone numbers are style, not errors.
    // Expanding an initialism (ASAP → As soon as possible) is a style opinion, not a fix.
    // "very good" → "excellent" is a rewrite of the user's wording, not a correction.
    if (l.lint_kind() === 'Formatting' || l.lint_kind() === 'Enhancement' || (l.lint_kind() === 'Miscellaneous' && /^[A-Za-z]{2,}$/.test(word))) return false;
    // An all-caps abbreviation (EOD, PDF) is not a misspelling, and a dialect spelling is the user's choice.
    if (l.lint_kind() === 'Spelling' && (/^[A-Z]{2,}s?$/.test(word) || (word.toLowerCase() !== to.toLowerCase() && dialectKey(word) === dialectKey(to)))) return false;
    // Harper reads "4B" as "4 bytes", "Your the" as a repeat of "Your" and "It's Dr. Smith's" as a wrong "its".
    if (l.lint_kind() === 'WordChoice' && /^\s/.test(to)) return false;
    if (l.lint_kind() === 'Repetition' && new Set(word.toLowerCase().split(/\s+/)).size > 1) return false;
    if (l.lint_kind() === 'Agreement' && /^it's$/i.test(word) && /^\s+[A-Z]/.test(fixed.slice(end))) return false;
    if (['Spelling', 'Typo'].includes(l.lint_kind()) && NOT_A_TYPO.test(word)) return false;
    // A misspelling cut to its first half (Thankyou → Thank) or split into two words (belive → be live) loses meaning; only
    // boundary errors (alot → a lot) are real splits.
    if (['Spelling', 'Typo'].includes(l.lint_kind()) && (/\s/.test(to) || (to.length < word.length - 2 && word.toLowerCase().startsWith(to.toLowerCase())))) return false;
    if (l.lint_kind() === 'Spelling' && editDistance(word.toLowerCase(), to.toLowerCase()) > Math.max(2, Math.ceil(word.length / 3))) return false;
    // Shortening a word by two letters or more is not a typo fix (tonite → tone), and a long word swapped for a distant
    // one is a wrong guess (untill → distill). Phrases ("Should of" → "Should have") are left to Harper.
    if (l.lint_kind() === 'Spelling' && to.length <= word.length - 2) return false;
    if (l.lint_kind() === 'WordChoice' && /^\w{5,}$/.test(word) && editDistance(word.toLowerCase(), to.toLowerCase()) > 2) return false;
    return !(/^[A-Z][a-z]/.test(word) && to === word.toUpperCase()) && !(word.length > 1 && to.length === 1);
  };
  for (let i = 0; i < 40; i++) {
    const lint = (await harper.lint(fixed)).find(usable);
    if (!lint) break;
    const span = lint.span();
    const before = fixed.slice(span.start, span.end);
    tried.add(`${span.start}:${before}`);
    const next = await harper.applySuggestion(fixed, lint, best(lint));
    if (next === fixed) break;
    changes.push(`${before} → ${next.slice(span.start, span.end + (next.length - fixed.length)) || '∅'}`);
    fixed = next;
  }
  return { fixed, changes };
}

module.exports = { jsonToDto, parseJson, fixGrammar, DTO_LANGUAGES };
